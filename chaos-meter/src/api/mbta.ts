// mbta.ts: this file talks and interacts with the MBTA API to fetch real-time vehicle data. It turns the raw JSON:API response into simple Vehicle objects.

const API_KEY = import.meta.env.VITE_MBTA_API_KEY;
const BASE_URL = "https://api-v3.mbta.com";

// ---- What the API sends us (only the fields we use) ----
interface VehicleResource {
  id: string;
  attributes: {
    latitude: number;
    longitude: number;
    bearing: number | null;
    current_status: string;
    direction_id: number;
    label: string;
    updated_at: string;
  };
  relationships: {
    route: { data: { id: string } | null };
    stop: { data: { id: string } | null };
  };
}

interface IncludedResource {
  id: string;
  type: string; // "stop" or "route"
  attributes: {
    name?: string;                     // stops have a name
    long_name?: string;                // routes have a long_name
    color?: string;                    // routes have a hex color (no #)
    direction_destinations?: string[]; // e.g. ["Ashmont/Braintree", "Alewife"]
  };
}

// ---- The simple shape the rest of our app uses ----
export interface Vehicle {
  id: string;
  label: string;
  lat: number;
  lng: number;
  bearing: number | null;
  status: string;
  routeId: string;
  routeName: string;
  color: string;
  direction: string;
  nextStop: string;
  updatedAt: string;
}

export async function getVehicles(): Promise<Vehicle[]> {
    const params = new URLSearchParams({
        "filter[route_type]": "0,1",     // 0 = light rail (Green), 1 = subway (Red/Orange/Blue)
        include: "stop,route",           // also return the related stop/route data
        api_key: API_KEY,
    });

    const res = await fetch(`${BASE_URL}/vehicles?${params}`);
    if (!res.ok) throw new Error(`MBTA API error: ${res.status}`);

    const json: { data: VehicleResource[]; included?: IncludedResource[] } = await res.json();

    // Lookup table so we can quickly find "stop place-pktrm"
    const lookup = new Map<string, IncludedResource>();
    for (const item of json.included ?? []) {
        lookup.set(`${item.type}:${item.id}`, item);
    }

    return json.data.map((v) => {
        const routeId = v.relationships.route.data?.id ?? "";
        const stopId = v.relationships.stop.data?.id;
        const route = lookup.get(`route:${routeId}`);
        const stop = stopId ? lookup.get(`stop:${stopId}`) : undefined;
        const dir = v.attributes.direction_id;

        // If the route or stop is not found in the lookup, default to empty strings
        return {
            id: v.id,
            label: v.attributes.label,
            lat: v.attributes.latitude,
            lng: v.attributes.longitude,
            bearing: v.attributes.bearing,
            status: v.attributes.current_status,
            routeId,
            routeName: route?.attributes.long_name ?? routeId,
            color: `#${route?.attributes.color ?? "888888"}`,
            direction: route?.attributes.direction_destinations?.[dir] ?? `Direction ${dir}`,
            nextStop: stop?.attributes.name ?? "Unknown stop",
            updatedAt: v.attributes.updated_at,
        };
    });
}




// ----- Alerts -----
interface AlertResource {
  id: string;
  attributes: {
    header: string;      // the short description riders see
    effect: string;      // e.g. "DELAY", "SHUTTLE", "SUSPENSION"
    severity: number;    // 0 (minor) to 10 (severe)
    lifecycle: string;   // "NEW", "ONGOING", "UPCOMING"...
    updated_at: string;
    informed_entity: { route?: string }[]; // which routes/stops it affects
    active_period: { start: string; end: string | null }[];    // the time period during which the alert is active
  };
}

export interface Alert {
  id: string;
  header: string;
  effect: string;
  severity: number;
  lifecycle: string;
  routes: string[];
  updatedAt: string;
  startsAt: string;
  endsAt: string | null; // null = no end date announced
}


export async function getAlerts(): Promise<Alert[]> {
    const params = new URLSearchParams({
      "filter[route_type]": "0,1",
      "filter[datetime]": "NOW",       // only show alerts relevant to the current time
      api_key: API_KEY,
    });

    const res = await fetch(`${BASE_URL}/alerts?${params}`);
    if (!res.ok) throw new Error(`MBTA API error: ${res.status}`);

    const json: { data: AlertResource[] } = await res.json();

    return json.data.map((a) => ({
        id: a.id,
        header: a.attributes.header,
        effect: a.attributes.effect,
        severity: a.attributes.severity,
        lifecycle: a.attributes.lifecycle,

        // One alert can list the same route many times (once per stop), so remove duplicates
        routes: [
          ...new Set(
            a.attributes.informed_entity
            .map((e) => e.route)
            .filter((r): r is string => !!r)   // this is a type predicate; it tells TypeScript that the result is a string, so the array does not contain any undefined routes as a result of some entries are stops missing a route
          ),
        ],
        startsAt: a.attributes.active_period[0]?.start ?? a.attributes.updated_at,
        endsAt: a.attributes.active_period.at(-1)?.end ?? null,
        updatedAt: a.attributes.updated_at,
    }));
}




// ---- Predictions at downtown stations (for headways) ----
interface PredictionResource {
  attributes: {
    arrival_time: string | null;
    departure_time: string | null;
    direction_id: number;
    schedule_relationship: string | null; // e.g. "CANCELLED", "SKIPPED", or null for normal
  };
  relationships: {
    route: { data: { id: string } };
    stop: { data: { id: string } };   // the specific platform, e.g. "70075"
  };
}

export interface Prediction {
  routeId: string;
  stopId: string;
  directionId: number;
  time: number; // milliseconds since 1970, so times are easy to subtract
}

export async function getDowntownPredictions(): Promise<Prediction[]> {
  const params = new URLSearchParams({
    // Park Street, Downtown Crossing, Government Center: every T line stops at one of them
    "filter[stop]": "place-pktrm,place-dwnxg,place-gover",
    "filter[route]": "Red,Orange,Blue,Green-B,Green-C,Green-D,Green-E",
    api_key: API_KEY,
  });

  const res = await fetch(`${BASE_URL}/predictions?${params}`);
  if (!res.ok) throw new Error(`MBTA API error: ${res.status}`);

  const json: { data: PredictionResource[] } = await res.json();

  const predictions: Prediction[] = [];
  for (const p of json.data) {
    const { arrival_time, departure_time, direction_id, schedule_relationship } = p.attributes;
    const time = arrival_time ?? departure_time;   // at the first stop of a trip, a train only departs, so it has no arrival time. This falls back to the departure time.
    // Cancelled or skipped predictions have no useful arrival time, as they are not coming
    if (!time || schedule_relationship === "CANCELLED" || schedule_relationship === "SKIPPED") continue;

    predictions.push({
      routeId: p.relationships.route.data.id,
      stopId: p.relationships.stop.data.id,
      directionId: direction_id,
      time: new Date(time).getTime(),
    });
  }

  return predictions;
}




// ---- My Commute: stations and their next arrivals ----
const TRAIN_ROUTES = "Red,Mattapan,Orange,Blue,Green-B,Green-C,Green-D,Green-E";

export interface Station {
  id: string;   // e.g. "place-kencl"
  name: string; // e.g. "Kenmore"
}

export async function getStations(): Promise<Station[]> {
  const params = new URLSearchParams({
    "filter[route]": TRAIN_ROUTES, // filtering by route returns whole stations, not single platforms
    api_key: API_KEY,
  });

  const res = await fetch(`${BASE_URL}/stops?${params}`);
  if (!res.ok) throw new Error(`MBTA API error: ${res.status}`);

  const json: { data: { id: string; attributes: { name: string } }[] } = await res.json();

  return json.data
    .map((s) => ({ id: s.id, name: s.attributes.name }))
    .sort((a, b) => a.name.localeCompare(b.name)); // alphabetical for the dropdown
}

interface ArrivalResource {
  id: string;
  attributes: {
    arrival_time: string | null;
    departure_time: string | null;
    schedule_relationship: string | null;
  };
  relationships: {
    route: { data: { id: string } };
    trip: { data: { id: string } };
  };
}

interface TripResource {
  id: string;
  attributes: { headsign: string }; // where the train is going, e.g. "Boston College"
}

export interface Arrival {
  id: string;
  routeId: string;
  headsign: string;
  time: number; // milliseconds
}

export async function getArrivals(stationId: string): Promise<Arrival[]> {
  const params = new URLSearchParams({
    "filter[stop]": stationId,
    "filter[route]": TRAIN_ROUTES,
    include: "trip", // so we get each train's headsign
    api_key: API_KEY,
  });

  const res = await fetch(`${BASE_URL}/predictions?${params}`);
  if (!res.ok) throw new Error(`MBTA API error: ${res.status}`);

  const json: { data: ArrivalResource[]; included?: TripResource[] } = await res.json();

  // Lookup: trip id -> headsign
  const headsigns = new Map<string, string>();
  for (const t of json.included ?? []) {
    headsigns.set(t.id, t.attributes.headsign);
  }

  const arrivals: Arrival[] = [];
  for (const p of json.data) {
    const { arrival_time, departure_time, schedule_relationship } = p.attributes;
    const time = arrival_time ?? departure_time;
    if (!time || schedule_relationship === "CANCELLED" || schedule_relationship === "SKIPPED") continue;

    arrivals.push({
      id: p.id,
      routeId: p.relationships.route.data.id,
      headsign: headsigns.get(p.relationships.trip.data.id) ?? "Unknown",
      time: new Date(time).getTime(),
    });
  }
  return arrivals;
}