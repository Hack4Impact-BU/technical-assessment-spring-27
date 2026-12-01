import {
  serviceMode,
  type Route,
  type Vehicle,
  type ServiceAlert,
} from "./types";

export interface Resource {
  id: string;
  type: string;
  attributes: Record<string, unknown>;
  relationships?: Record<
    string,
    { data?: { id: string; type: string } | null }
  >;
}
export interface Document {
  data: Resource[];
  included?: Resource[];
  links?: { next?: string | null };
}
const BASE = "https://api-v3.mbta.com";
const text = (value: unknown, fallback = "") =>
  typeof value === "string" ? value : fallback;
const number = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) ? value : null;
const strings = (value: unknown): string[] =>
  Array.isArray(value) ? value.map((v) => text(v)) : [];

export class ApiError extends Error {
  constructor(
    message: string,
    public retryAfterMs = 30_000,
  ) {
    super(message);
  }
}

function responseError(response: Response): ApiError {
  const retry = response.headers.get("retry-after");
  const seconds = retry ? Number(retry) : NaN;
  const reset = Number(response.headers.get("x-ratelimit-reset")) * 1000;
  const delay = Number.isFinite(seconds)
    ? seconds * 1000
    : retry
      ? Date.parse(retry) - Date.now()
      : reset - Date.now();
  return new ApiError(
    response.status === 429
      ? "MBTA request limit reached. Retrying after a short pause."
      : `MBTA is unavailable (${response.status}).`,
    Math.max(30_000, Number.isFinite(delay) ? delay : 30_000),
  );
}

// Pagination is collected before publishing a snapshot, so counts never show a partial page.
export async function fetchCollection(
  path: string,
  signal: AbortSignal,
): Promise<Document> {
  let next: string | null = new URL(path, BASE).href;
  const data = new Map<string, Resource>();
  const included = new Map<string, Resource>();
  const visited = new Set<string>();
  while (next) {
    if (new URL(next).origin !== BASE || visited.has(next))
      throw new ApiError("Unexpected MBTA pagination response.");
    visited.add(next);
    const upstream = new URL(next);
    const response = await fetch(
      `/api/mbta${upstream.pathname}${upstream.search}`,
      {
        signal: AbortSignal.any([signal, AbortSignal.timeout(15_000)]),
      },
    );
    if (!response.ok) throw responseError(response);
    const doc: Document = await response.json();
    if (!Array.isArray(doc.data))
      throw new ApiError("MBTA returned an unexpected response.");
    doc.data.forEach((r) => data.set(`${r.type}:${r.id}`, r));
    doc.included?.forEach((r) => included.set(`${r.type}:${r.id}`, r));
    next = doc.links?.next ? new URL(doc.links.next, BASE).href : null;
  }
  return { data: [...data.values()], included: [...included.values()] };
}

export function normalizeRoutes(doc: Document): Route[] {
  return doc.data
    .filter((r) => r.type === "route")
    .map((r) => {
      const type = number(r.attributes.type);
      const shortName = text(r.attributes.short_name);
      const name = text(r.attributes.long_name) || shortName || r.id;
      return {
        id: r.id,
        name,
        shortName: r.id.startsWith("Green-")
          ? r.id.replace("Green-", "Green ")
          : shortName || (type === 2 || type === 4 ? name : r.id),
        color: /^[\da-f]{6}$/i.test(text(r.attributes.color))
          ? `#${r.attributes.color}`
          : "#a3b5a8",
        directions: strings(r.attributes.direction_names),
        destinations: strings(r.attributes.direction_destinations),
        order: number(r.attributes.sort_order) ?? 999999,
        type,
        mode: serviceMode(type, shortName),
        listed: r.attributes.listed_route !== false,
      };
    })
    .sort((a, b) => a.order - b.order);
}
export function normalizeVehicles(doc: Document): Vehicle[] {
  const stops = new Map(
    doc.included
      ?.filter((r) => r.type === "stop")
      .map((r) => [
        r.id,
        { id: r.id, name: text(r.attributes.name, "Stop unavailable") },
      ]),
  );
  return doc.data
    .map((r) => ({
      id: r.id,
      label: text(r.attributes.label, r.id),
      routeId: r.relationships?.route?.data?.id ?? "",
      latitude: number(r.attributes.latitude),
      longitude: number(r.attributes.longitude),
      directionId: number(r.attributes.direction_id),
      status: text(r.attributes.current_status),
      stop: stops.get(r.relationships?.stop?.data?.id ?? "") ?? null,
      updatedAt: text(r.attributes.updated_at) || null,
    }))
    .filter((v) => v.routeId);
}
export function normalizeAlerts(doc: Document): ServiceAlert[] {
  return doc.data
    .map((r) => {
      const entities = (
        Array.isArray(r.attributes.informed_entity)
          ? r.attributes.informed_entity
          : []
      ) as { route?: string; route_type?: number }[];
      const severity = number(r.attributes.severity);
      return {
        id: r.id,
        header: text(r.attributes.header, "Service advisory"),
        description: text(r.attributes.description),
        effect: text(r.attributes.effect, "SERVICE_CHANGE")
          .replaceAll("_", " ")
          .toLowerCase(),
        severity:
          severity !== null && severity >= 0 && severity <= 10
            ? severity
            : null,
        routeIds: [
          ...new Set(entities.flatMap((e) => (e.route ? [e.route] : []))),
        ],
        routeTypes: [
          ...new Set(
            entities.flatMap((e) =>
              !e.route && typeof e.route_type === "number"
                ? [e.route_type]
                : [],
            ),
          ),
        ],
      };
    })
    .sort((a, b) => (b.severity ?? -1) - (a.severity ?? -1));
}

export const loadRoutes = async (signal: AbortSignal) =>
  normalizeRoutes(
    await fetchCollection(
      "/routes?filter[listed_route]=false&page[limit]=1000",
      signal,
    ),
  );
export const loadVehicles = async (signal: AbortSignal) => {
  const response = await fetch("/api/vehicles", {
    signal: AbortSignal.any([signal, AbortSignal.timeout(15_000)]),
  });
  if (!response.ok) throw responseError(response);
  const document: Document = await response.json();
  if (!Array.isArray(document.data))
    throw new ApiError("MBTA returned an unexpected response.");
  return normalizeVehicles(document);
};
export const loadAlerts = async (signal: AbortSignal) =>
  normalizeAlerts(
    await fetchCollection(
      "/alerts?filter[route_type]=0,1,2,3,4&filter[datetime]=NOW&page[limit]=100",
      signal,
    ),
  );
