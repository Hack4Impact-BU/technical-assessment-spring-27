// mbta.ts — every call our app makes to the MBTA V3 API lives in this one file.
// Components never call fetch() directly. These functions build the URL, add the API key,
// handle errors, and convert raw JSON:API objects into our simpler app types (types.ts).

import type { Alert, ListResponse, Prediction, Resource, Route, Station, Vehicle, VehicleStatus } from './types'

const BASE_URL = 'https://api-v3.mbta.com'
const API_KEY = import.meta.env.VITE_MBTA_API_KEY ?? '' // from .env.local or Vercel settings
export const HAS_API_KEY = API_KEY !== ''
const ROUTE_TYPES = '0,1,2,3' // light rail (Green/Mattapan), subway, commuter rail, bus

/** Full API URL with query params. The key goes in the URL because EventSource (streaming) can't send headers. */
export function buildUrl(path: string, params: Record<string, string> = {}): string {
  const url = new URL(path, BASE_URL)
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value)
  if (HAS_API_KEY) url.searchParams.set('api_key', API_KEY)
  return url.toString()
}

/** fetch() + JSON + friendly errors. `<T>` = the shape the caller expects back. */
async function getJson<T>(path: string, params: Record<string, string> = {}, signal?: AbortSignal): Promise<T> {
  const response = await fetch(buildUrl(path, params), { signal })
  if (response.status === 429) throw new Error('MBTA rate limit reached. Adding an API key raises the limit.')
  if (!response.ok) throw new Error(`MBTA API error (${response.status})`)
  return response.json()
}

/** Reads a related object's id, e.g. relId(vehicle, 'route') → "Red". */
const relId = (resource: Resource<unknown>, name: string) => resource.relationships?.[name]?.data?.id ?? null

// ---------- Vehicles ----------

interface VehicleAttrs {
  label: string
  latitude: number
  longitude: number
  bearing: number | null
  speed: number | null
  current_status: VehicleStatus
  direction_id: 0 | 1
}

/** Shared by the normal fetch and the live stream. `fields` = only send attributes we use (smaller responses). */
export const VEHICLE_PARAMS = {
  'filter[route_type]': ROUTE_TYPES,
  'fields[vehicle]': 'label,latitude,longitude,bearing,speed,current_status,direction_id',
}

/** Raw vehicle → Vehicle. Exported because the live stream receives the same raw format. */
export function toVehicle(raw: Resource<VehicleAttrs>): Vehicle {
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
    routeId: relId(raw, 'route') ?? '',
    stopId: relId(raw, 'stop'),
    tripId: relId(raw, 'trip'),
  }
}

export async function fetchVehicles(signal?: AbortSignal): Promise<Vehicle[]> {
  const body = await getJson<ListResponse<VehicleAttrs>>('/vehicles', VEHICLE_PARAMS, signal)
  return body.data.map(toVehicle)
}

// ---------- Routes ----------

interface RouteAttrs {
  long_name: string
  short_name: string
  type: number
  direction_names: string[]
  direction_destinations: string[]
}

export async function fetchRoutes(signal?: AbortSignal): Promise<Route[]> {
  const body = await getJson<ListResponse<RouteAttrs>>('/routes', { 'filter[type]': ROUTE_TYPES }, signal)
  return body.data.map(({ id, attributes: a }) => ({
    id,
    longName: a.long_name,
    shortName: a.short_name,
    type: a.type,
    directionNames: a.direction_names,
    directionDestinations: a.direction_destinations,
  }))
}

// ---------- Alerts ----------

interface AlertAttrs {
  header: string
  description: string | null
  effect: string
  severity: number
  cause: string
  updated_at: string
  informed_entity: { route?: string }[] // every route/stop the alert touches
  active_period: { end: string | null }[]
}

export async function fetchAlerts(signal?: AbortSignal): Promise<Alert[]> {
  const body = await getJson<ListResponse<AlertAttrs>>(
    '/alerts',
    { 'filter[route_type]': ROUTE_TYPES, 'filter[datetime]': 'NOW' }, // NOW = only alerts in effect right now
    signal,
  )
  return body.data.map(({ id, attributes: a }) => ({
    id,
    header: a.header,
    description: a.description,
    effect: a.effect,
    severity: a.severity,
    cause: a.cause,
    updatedAt: a.updated_at,
    // A Set removes duplicate route ids; filter(Boolean) drops entries with no route.
    routeIds: [...new Set(a.informed_entity.map((e) => e.route ?? ''))].filter(Boolean),
    activeUntil: a.active_period[0]?.end ?? null,
  }))
}

// ---------- Stations & predictions (My Commute) ----------

/** All ~275 "parent stations" (e.g. Park Street as a whole, not one platform), A→Z. */
export async function fetchStations(): Promise<Station[]> {
  const body = await getJson<ListResponse<Omit<Station, 'id'>>>('/stops', {
    'filter[location_type]': '1',
    'fields[stop]': 'name,municipality',
  })
  return body.data.map((s) => ({ id: s.id, ...s.attributes })).sort((a, b) => a.name.localeCompare(b.name))
}

interface PredictionAttrs {
  arrival_time: string | null
  departure_time: string | null
  schedule_relationship: string | null
  status: string | null
}

/** Upcoming arrivals for several stations in ONE request, soonest first. */
export async function fetchPredictions(stationIds: string[], signal?: AbortSignal): Promise<Prediction[]> {
  if (stationIds.length === 0) return []
  const body = await getJson<ListResponse<PredictionAttrs>>(
    '/predictions',
    { 'filter[stop]': stationIds.join(','), include: 'stop,trip' },
    signal,
  )

  // Predictions point at platforms ("70076") and trips. The `included` objects let us look up
  // each platform's parent station and each trip's destination (headsign).
  const parentStation = new Map<string, string>()
  const headsign = new Map<string, string>()
  for (const inc of body.included ?? []) {
    if (inc.type === 'stop') parentStation.set(inc.id, relId(inc, 'parent_station') ?? inc.id)
    if (inc.type === 'trip') headsign.set(inc.id, String(inc.attributes.headsign))
  }

  const predictions: Prediction[] = []
  for (const p of body.data) {
    const a = p.attributes
    const time = a.arrival_time ?? a.departure_time
    if (!time || a.schedule_relationship === 'CANCELLED' || a.schedule_relationship === 'SKIPPED') continue
    const stopId = relId(p, 'stop') ?? ''
    predictions.push({
      id: p.id,
      time,
      routeId: relId(p, 'route') ?? '',
      stationId: parentStation.get(stopId) ?? stopId,
      headsign: headsign.get(relId(p, 'trip') ?? '') ?? 'Unknown destination',
      status: a.status,
    })
  }
  // ISO timestamps in the same timezone sort correctly as plain strings.
  return predictions.sort((a, b) => a.time.localeCompare(b.time))
}

// ---------- Map extras ----------

/** Encoded route lines ("polylines") for a set of routes. */
export async function fetchShapes(routeIds: string[]): Promise<string[]> {
  const body = await getJson<ListResponse<{ polyline: string }>>('/shapes', { 'filter[route]': routeIds.join(',') })
  // Routes have many variants; "canonical-*" shapes are the main official path (Silver Line has none → use all).
  const canonical = body.data.filter((s) => s.id.startsWith('canonical-'))
  return (canonical.length > 0 ? canonical : body.data).map((s) => s.attributes.polyline)
}

/** One attribute of one object, e.g. lookup('/stops/70061', 'name'). Cached so re-opening a popup is free. */
const lookupCache = new Map<string, string>()
export async function lookup(path: string, field: string): Promise<string> {
  if (!lookupCache.has(path)) {
    const body = await getJson<{ data: Resource }>(path)
    lookupCache.set(path, String(body.data.attributes[field]))
  }
  return lookupCache.get(path)!
}
