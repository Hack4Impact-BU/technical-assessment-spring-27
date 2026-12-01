const CACHE_SECONDS: Record<string, number> = {
  routes: 600,
  stops: 3600,
  shapes: 300,
  alerts: 30,
  predictions: 15,
};
const ALLOWED_PARAMETERS = new Set([
  "page[offset]",
  "page[limit]",
  "filter[listed_route]",
  "filter[route_type]",
  "filter[route]",
  "filter[stop]",
  "filter[id]",
  "filter[datetime]",
  "include",
  "sort",
]);

export async function GET(request: Request) {
  const incoming = new URL(request.url);
  const resource = incoming.pathname.split("/").pop() ?? "";
  if (!Object.hasOwn(CACHE_SECONDS, resource))
    return Response.json({ error: "Unknown MBTA resource" }, { status: 404 });
  const revalidate = CACHE_SECONDS[resource];
  if (
    [...incoming.searchParams.keys()].some(
      (key) => !ALLOWED_PARAMETERS.has(key),
    )
  ) {
    return Response.json(
      { error: "Unsupported MBTA parameter" },
      { status: 400 },
    );
  }
  const upstreamUrl = new URL(`https://api-v3.mbta.com/${resource}`);
  upstreamUrl.search = incoming.search;
  const requestHeaders = new Headers({ accept: "application/vnd.api+json" });
  if (process.env.MBTA_API_KEY)
    requestHeaders.set("x-api-key", process.env.MBTA_API_KEY);
  const responseHeaders = new Headers({ "Cache-Control": "no-store" });
  try {
    const response = await fetch(upstreamUrl, {
      headers: requestHeaders,
      signal: request.signal,
      next: { revalidate },
    });
    for (const name of ["retry-after", "x-ratelimit-reset"]) {
      const value = response.headers.get(name);
      if (value) responseHeaders.set(name, value);
    }
    if (!response.ok) {
      return Response.json(
        { error: "MBTA data unavailable" },
        { status: response.status, headers: responseHeaders },
      );
    }
    responseHeaders.set("Content-Type", "application/vnd.api+json");
    responseHeaders.set("Cache-Control", "public, max-age=0, must-revalidate");
    responseHeaders.set(
      "Vercel-CDN-Cache-Control",
      `public, s-maxage=${revalidate}, stale-while-revalidate=5`,
    );
    return new Response(response.body, {
      status: 200,
      headers: responseHeaders,
    });
  } catch {
    return Response.json(
      { error: "MBTA data unavailable" },
      { status: 502, headers: responseHeaders },
    );
  }
}
