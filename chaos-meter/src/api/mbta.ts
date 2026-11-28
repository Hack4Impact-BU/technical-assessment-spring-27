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