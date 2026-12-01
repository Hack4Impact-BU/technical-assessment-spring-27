import { fetchCollection, type Document } from "./api";
import type { Route, Stop } from "./types";

type Resource = Document["data"][number];
export type Prediction = {
  id: string;
  stationId: string;
  routeId: string;
  destination: string;
  directionId: number | null;
  time: string | null;
  status: string | null;
};
export type ArrivalGroup = {
  key: string;
  destination: string;
  arrivals: Prediction[];
};

export function groupPredictions(
  predictions: Prediction[],
  stationId: string,
  routes: Route[],
  now: number,
): ArrivalGroup[] {
  const routeById = new Map(routes.map((route) => [route.id, route]));
  const timestamp = (time: string | null) => {
    const parsed = time ? Date.parse(time) : NaN;
    return Number.isFinite(parsed) ? parsed : Infinity;
  };
  const arrivals = predictions
    .filter(
      (item) =>
        item.stationId === stationId && timestamp(item.time) >= now - 60000,
    )
    .sort((a, b) => {
      const first = timestamp(a.time);
      const second = timestamp(b.time);
      return first === second ? 0 : first - second;
    });
  const groups = new Map<string, ArrivalGroup>();
  for (const arrival of arrivals) {
    const route = routeById.get(arrival.routeId);
    const fallback =
      arrival.directionId === null
        ? ""
        : (route?.destinations[arrival.directionId] ?? "");
    const destination = (arrival.destination.trim() || fallback.trim()).replace(
      /\s+/g,
      " ",
    );
    const key = destination
      ? `destination:${destination.toLocaleLowerCase()}`
      : `unknown:${arrival.routeId}:${arrival.directionId ?? "none"}`;
    if (!groups.has(key))
      groups.set(key, {
        key,
        destination: destination || "Destination unavailable",
        arrivals: [],
      });
    groups.get(key)!.arrivals.push(arrival);
  }
  return [...groups.values()];
}

export function normalizeStations(resources: Resource[]): Stop[] {
  const stations = new Map<string, Stop>();
  for (const stop of resources) {
    const name = stop.attributes.name;
    if (typeof name !== "string" || !name.trim()) continue;
    const parent = stop.relationships?.parent_station?.data?.id;
    const type = stop.attributes.location_type;
    if (parent) {
      if (!stations.has(parent)) stations.set(parent, { id: parent, name });
    } else if (type === 0 || type === 1) {
      stations.set(stop.id, { id: stop.id, name });
    }
  }
  return [...stations.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export async function loadStations(
  signal: AbortSignal,
  route = "subway",
): Promise<Stop[]> {
  const params = new URLSearchParams({ "page[limit]": "100" });
  if (route === "subway") params.set("filter[route_type]", "0,1");
  else params.set("filter[route]", route);
  const document = await fetchCollection(`/stops?${params}`, signal);
  return normalizeStations(document.data);
}

export function normalizePredictions(
  document: Document,
  stationIds: string[],
): Prediction[] {
  const stations = new Set(stationIds);
  const included = new Map(
    document.included?.map((resource) => [
      `${resource.type}:${resource.id}`,
      resource,
    ]),
  );
  return document.data.flatMap((prediction) => {
    const stopId = prediction.relationships?.stop?.data?.id;
    const routeId = prediction.relationships?.route?.data?.id;
    if (!stopId || !routeId) return [];
    const stop = included.get(`stop:${stopId}`);
    const parent = stop?.relationships?.parent_station?.data?.id;
    const stationId = stations.has(stopId) ? stopId : parent;
    if (!stationId || !stations.has(stationId)) return [];
    const tripId = prediction.relationships?.trip?.data?.id;
    const trip = tripId ? included.get(`trip:${tripId}`) : undefined;
    const arrival = prediction.attributes.arrival_time;
    const departure = prediction.attributes.departure_time;
    const time =
      typeof arrival === "string"
        ? arrival
        : typeof departure === "string"
          ? departure
          : null;
    const status =
      typeof prediction.attributes.status === "string"
        ? prediction.attributes.status
        : null;
    const direction = prediction.attributes.direction_id;
    return [
      {
        id: prediction.id,
        stationId,
        routeId,
        destination:
          typeof trip?.attributes.headsign === "string"
            ? trip.attributes.headsign
            : "",
        directionId: typeof direction === "number" ? direction : null,
        time,
        status,
      },
    ];
  });
}

export async function loadPredictions(
  stationIds: string[],
  signal: AbortSignal,
): Promise<Prediction[]> {
  if (!stationIds.length) return [];
  const params = new URLSearchParams({
    "filter[stop]": stationIds.join(","),
    "filter[route_type]": "0,1,2,3,4",
    include: "stop,trip",
    "page[limit]": "100",
  });
  const document = await fetchCollection(`/predictions?${params}`, signal);
  return normalizePredictions(document, stationIds);
}
