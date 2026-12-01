import type { Document, Resource } from "../../../data/api";

export async function GET(request: Request) {
  const base = "https://api-v3.mbta.com";
  const params = new URLSearchParams({
    "filter[route_type]": "0,1,2,3,4",
    include: "stop",
    "page[limit]": "1000",
    "fields[vehicle]":
      "label,latitude,longitude,current_status,direction_id,updated_at,route,stop",
    "fields[stop]": "name",
  });
  let next: string | null = `${base}/vehicles?${params}`;
  const seen = new Set<string>();
  const data = new Map<string, Resource>();
  const included = new Map<string, Resource>();
  try {
    while (next) {
      if (new URL(next).origin !== base || seen.has(next))
        return Response.json(
          { error: "Invalid MBTA pagination" },
          { status: 502, headers: { "Cache-Control": "no-store" } },
        );
      seen.add(next);
      const headers = new Headers({ accept: "application/vnd.api+json" });
      if (process.env.MBTA_API_KEY)
        headers.set("x-api-key", process.env.MBTA_API_KEY);
      const response = await fetch(next, {
        headers,
        signal: request.signal,
        next: { revalidate: 1 },
      });
      if (!response.ok) {
        const outgoing = new Headers({ "Cache-Control": "no-store" });
        for (const header of ["retry-after", "x-ratelimit-reset"]) {
          const value = response.headers.get(header);
          if (value) outgoing.set(header, value);
        }
        return Response.json(
          { error: "MBTA vehicle data unavailable" },
          { status: response.status, headers: outgoing },
        );
      }
      const document: Document = await response.json();
      if (!Array.isArray(document.data))
        return Response.json(
          { error: "Invalid MBTA response" },
          { status: 502, headers: { "Cache-Control": "no-store" } },
        );
      document.data.forEach((resource) => {
        const {
          label,
          latitude,
          longitude,
          current_status,
          direction_id,
          updated_at,
        } = resource.attributes;
        const route = resource.relationships?.route?.data;
        const stop = resource.relationships?.stop?.data;
        data.set(`${resource.type}:${resource.id}`, {
          id: resource.id,
          type: resource.type,
          attributes: {
            label,
            latitude,
            longitude,
            current_status,
            direction_id,
            updated_at,
          },
          relationships: {
            ...(route && {
              route: { data: { id: route.id, type: route.type } },
            }),
            ...(stop && { stop: { data: { id: stop.id, type: stop.type } } }),
          },
        });
      });
      document.included?.forEach((resource) => {
        if (resource.type === "stop") {
          included.set(`${resource.type}:${resource.id}`, {
            id: resource.id,
            type: resource.type,
            attributes: { name: resource.attributes.name },
          });
        }
      });
      next = document.links?.next
        ? new URL(document.links.next, base).href
        : null;
    }
    return Response.json(
      { data: [...data.values()], included: [...included.values()] },
      {
        headers: {
          "Cache-Control":
            "public, max-age=0, s-maxage=1, stale-while-revalidate=5",
        },
      },
    );
  } catch {
    return Response.json(
      { error: "MBTA vehicle data unavailable" },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
