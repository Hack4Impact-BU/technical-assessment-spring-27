// mbta.ts — every call our app makes to the MBTA V3 API lives in this one file.
// Components never call fetch() directly; they call these functions instead.
// That keeps URL-building, API-key handling, and error messages in one place.

import type {
  Alert,
  JsonApiList,
  JsonApiResource,
  Prediction,
  ResourceRef,
  Route,
  Station,
  Vehicle,
  VehicleStatus,
} from './types'

export const BASE_URL = 'https://api-v3.mbta.com'

/** The API key from .env.local (or Vercel's env settings). Empty string if not set. */
export const API_KEY = import.meta.env.VITE_MBTA_API_KEY ?? ''
export const HAS_API_KEY = API_KEY.length > 0

/** Route types we care about: 0 light rail (Green/Mattapan), 1 subway, 2 commuter rail, 3 bus. */
export const ROUTE_TYPES = '0,1,2,3'

/**
 * Builds a full API URL, e.g. buildUrl('/vehicles', { 'filter[route]': 'Red' })
 * → https://api-v3.mbta.com/vehicles?filter%5Broute%5D=Red&api_key=...
 * We send the key as a query parameter (not a header) so the browser doesn't need
 * an extra CORS "preflight" request, and because EventSource can't set headers.
 */
export function buildUrl(path: string, params: Record<string, string> = {}): string {
  const url = new URL(path, BASE_URL)
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value)
  }
  if (HAS_API_KEY) url.searchParams.set('api_key', API_KEY)
  return url.toString()
}

/** fetch() + JSON parsing + friendly errors. `<T>` lets callers say what shape they expect back. */
async function getJson<T>(path: string, params: Record<string, string>, signal?: AbortSignal): Promise<T> {
  const response = await fetch(buildUrl(path, params), { signal })
  if (response.status === 429) {
    throw new Error('The MBTA API rate limit was hit. Adding an API key raises the limit.')
  }
  if (!response.ok) {
    throw new Error(`MBTA API error (${response.status})`)
  }
  return response.json() as Promise<T>
}

/** Reads the id out of a relationship like relationships.route.data.id (or null if missing). */
function relId(resource: JsonApiResource<unknown>, name: string): string | null {
  const data = resource.relationships?.[name]?.data
  if (!data || Array.isArray(data)) return null
  return (data as ResourceRef).id
}

// ---------- Converters: raw JSON:API resource → our app type ----------

interface VehicleAttrs {
  label: string
  latitude: number
  longitude: number
  bearing: number | null
  speed: number | null
  current_status: VehicleStatus
  direction_id: 0 | 1
  updated_at: string
}

/** Exported because the live stream (useVehicles) receives the same raw format. */
export function toVehicle(raw: JsonApiResource<VehicleAttrs>): Vehicle {
  const a = raw.attributes
  return {
    id: raw.id,
    label: a.label,
    latitude: a.latitude,
    longitude: a.longitude,
    bearing: a.bearing ?? 0,
    speed: a.speed,
    currentStatus: a.current_status,
    directionId: a.direction_id,
    updatedAt: a.updated_at,
    routeId: relId(raw, 'route') ?? 'unknown',
    stopId: relId(raw, 'stop'),
    tripId: relId(raw, 'trip'),
  }
}

/** Query params for the vehicles feed. Shared by the one-off fetch and the live stream. */
export const VEHICLE_PARAMS: Record<string, string> = {
  'filter[route_type]': ROUTE_TYPES,
  // "fields" asks the API to send only the attributes we use → smaller, faster responses
  'fields[vehicle]': 'label,latitude,longitude,bearing,speed,current_status,direction_id,updated_at',
}

export async function fetchVehicles(signal?: AbortSignal): Promise<Vehicle[]> {
  const body = await getJson<JsonApiList<VehicleAttrs>>('/vehicles', VEHICLE_PARAMS, signal)
  return body.data.map(toVehicle)
}

interface RouteAttrs {
  long_name: string
  short_name: string
  color: string
  type: number
  direction_names: string[]
  direction_destinations: string[]
  sort_order: number
}

export async function fetchRoutes(signal?: AbortSignal): Promise<Route[]> {
  const body = await getJson<JsonApiList<RouteAttrs>>(
    '/routes',
    {
      'filter[type]': ROUTE_TYPES,
      'fields[route]': 'long_name,short_name,color,type,direction_names,direction_destinations,sort_order',
    },
    signal,
  )
  return body.data.map((raw) => ({
    id: raw.id,
    longName: raw.attributes.long_name,
    shortName: raw.attributes.short_name,
    color: raw.attributes.color,
    type: raw.attributes.type,
    directionNames: raw.attributes.direction_names,
    directionDestinations: raw.attributes.direction_destinations,
    sortOrder: raw.attributes.sort_order,
  }))
}

interface AlertAttrs {
  header: string
  description: string | null
  effect: string
  severity: number
  cause: string
  lifecycle: string
  service_effect: string
  updated_at: string
  informed_entity: { route?: string }[]
  active_period: { start: string; end: string | null }[]
}

export async function fetchAlerts(signal?: AbortSignal): Promise<Alert[]> {
  const body = await getJson<JsonApiList<AlertAttrs>>(
    '/alerts',
    {
      'filter[route_type]': ROUTE_TYPES,
      'filter[datetime]': 'NOW', // only alerts that are in effect right now
    },
    signal,
  )
  return body.data.map((raw) => {
    const a = raw.attributes
    // informed_entity lists every route/stop an alert touches. A Set removes duplicates.
    const routeIds = [...new Set(a.informed_entity.map((e) => e.route).filter((r): r is string => !!r))]
    return {
      id: raw.id,
      header: a.header,
      description: a.description,
      effect: a.effect,
      severity: a.severity,
      cause: a.cause,
      lifecycle: a.lifecycle,
      serviceEffect: a.service_effect,
      updatedAt: a.updated_at,
      routeIds,
      activeUntil: a.active_period[0]?.end ?? null,
    }
  })
}

interface StationAttrs {
  name: string
  latitude: number
  longitude: number
  municipality: string
}

/** All "parent stations" (location_type 1), e.g. Park Street as a whole rather than one platform. */
export async function fetchStations(signal?: AbortSignal): Promise<Station[]> {
  const body = await getJson<JsonApiList<StationAttrs>>(
    '/stops',
    { 'filter[location_type]': '1', 'fields[stop]': 'name,latitude,longitude,municipality' },
    signal,
  )
  return body.data
    .map((raw) => ({ id: raw.id, ...raw.attributes }))
    .sort((a, b) => a.name.localeCompare(b.name))
}

interface PredictionAttrs {
  arrival_time: string | null
  departure_time: string | null
  direction_id: 0 | 1
  schedule_relationship: string | null
  status: string | null
}

/**
 * Upcoming arrivals for one or more stations, in ONE request.
 * Predictions point at platform-level stops (e.g. "70076"), so we `include=stop` to learn
 * each platform's parent station, and `include=trip` to get the headsign ("Alewife").
 */
export async function fetchPredictions(stationIds: string[], signal?: AbortSignal): Promise<Prediction[]> {
  if (stationIds.length === 0) return []
  const body = await getJson<JsonApiList<PredictionAttrs>>(
    '/predictions',
    { 'filter[stop]': stationIds.join(','), include: 'stop,trip' },
    signal,
  )

  // Build lookup tables from the `included` resources.
  const parentOf = new Map<string, string>() // platform stop id → parent station id
  const headsignOf = new Map<string, string>() // trip id → headsign
  for (const inc of body.included ?? []) {
    if (inc.type === 'stop') parentOf.set(inc.id, relId(inc, 'parent_station') ?? inc.id)
    if (inc.type === 'trip') headsignOf.set(inc.id, String(inc.attributes.headsign ?? ''))
  }

  const results: Prediction[] = []
  for (const raw of body.data) {
    const a = raw.attributes
    const time = a.arrival_time ?? a.departure_time
    // Skip cancelled/skipped trips and predictions with no time at all.
    if (!time || a.schedule_relationship === 'CANCELLED' || a.schedule_relationship === 'SKIPPED') continue
    const stopId = relId(raw, 'stop') ?? ''
    const tripId = relId(raw, 'trip') ?? ''
    results.push({
      id: raw.id,
      time,
      directionId: a.direction_id,
      routeId: relId(raw, 'route') ?? '',
      stationId: parentOf.get(stopId) ?? stopId,
      headsign: headsignOf.get(tripId) || 'Unknown destination',
      status: a.status,
    })
  }
  // Soonest first. (We sort ourselves because the API's sort=arrival_time puts
  // departure-only predictions, e.g. at a bus's first stop, in the wrong place.)
  // ISO timestamps in the same timezone sort correctly as plain strings.
  return results.sort((a, b) => a.time.localeCompare(b.time))
}

/** Encoded polylines for route shapes (the lines drawn on the map). */
export async function fetchShapes(routeIds: string[], signal?: AbortSignal): Promise<{ id: string; polyline: string }[]> {
  const body = await getJson<JsonApiList<{ polyline: string }>>(
    '/shapes',
    { 'filter[route]': routeIds.join(',') },
    signal,
  )
  // The API returns many variants per route; "canonical-*" shapes are the main, official path.
  const canonical = body.data.filter((s) => s.id.startsWith('canonical-'))
  const chosen = canonical.length > 0 ? canonical : body.data
  return chosen.map((s) => ({ id: s.id, polyline: s.attributes.polyline }))
}

// ---------- Small one-off lookups for the map popup ----------
// Cached in memory so re-opening a popup doesn't hit the API again.

const stopNameCache = new Map<string, string>()
const headsignCache = new Map<string, string>()

export async function fetchStopName(stopId: string): Promise<string> {
  const cached = stopNameCache.get(stopId)
  if (cached) return cached
  const body = await getJson<{ data: JsonApiResource<{ name: string }> }>(`/stops/${stopId}`, { 'fields[stop]': 'name' })
  stopNameCache.set(stopId, body.data.attributes.name)
  return body.data.attributes.name
}

export async function fetchTripHeadsign(tripId: string): Promise<string> {
  const cached = headsignCache.get(tripId)
  if (cached) return cached
  const body = await getJson<{ data: JsonApiResource<{ headsign: string }> }>(`/trips/${tripId}`, { 'fields[trip]': 'headsign' })
  headsignCache.set(tripId, body.data.attributes.headsign)
  return body.data.attributes.headsign
}
