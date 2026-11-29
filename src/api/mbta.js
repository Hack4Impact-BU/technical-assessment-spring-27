import { ALL_ROUTE_IDS } from '../constants/lines'

const BASE_URL = 'https://api-v3.mbta.com'
// Strip quotes, spaces, and Windows line endings that sneak in when editing .env.
// A stray \r makes the header invalid and every request fails.
const API_KEY = (import.meta.env.VITE_MBTA_API_KEY ?? '').replace(/["'\s]/g, '')
let useKey = Boolean(API_KEY)

async function get(path, params = {}) {
  const url = new URL(path, BASE_URL)
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value)

  const headers = { Accept: 'application/vnd.api+json' }
  if (useKey) headers['x-api-key'] = API_KEY

  // A rejected key shouldn't take the whole app down: warn once and continue keyless.
  // MBTA's 403 for a bad key has no CORS header, so the browser reports it as a
  // network error (fetch throws) rather than a readable 403. Handle both.
  const dropKey = () => {
    console.warn('MBTA rejected VITE_MBTA_API_KEY. Check the key in .env. Continuing without it.')
    useKey = false
    return get(path, params)
  }

  let res
  try {
    res = await fetch(url, { headers })
  } catch (err) {
    if (useKey) return dropKey()
    throw err
  }
  if (useKey && (res.status === 401 || res.status === 403)) return dropKey()
  if (res.status === 429) throw new Error('MBTA rate limit hit. Try again in a minute.')
  if (!res.ok) throw new Error(`MBTA API error ${res.status}`)
  return res.json()
}

// The API returns JSON:API: related records live in `included`, keyed by type + id.
function indexIncluded(included = []) {
  const map = new Map()
  for (const item of included) map.set(`${item.type}:${item.id}`, item)
  return map
}

function related(index, rel) {
  const ref = rel?.data
  return ref ? index.get(`${ref.type}:${ref.id}`) : undefined
}

const routeFilter = ALL_ROUTE_IDS.join(',')

export async function fetchRoutes() {
  const json = await get('/routes', { 'filter[id]': routeFilter })
  return Object.fromEntries(
    json.data.map((r) => [
      r.id,
      {
        id: r.id,
        name: r.attributes.long_name,
        shortName: r.attributes.short_name,
        color: `#${r.attributes.color}`,
        directionNames: r.attributes.direction_names,
        destinations: r.attributes.direction_destinations,
      },
    ]),
  )
}

export async function fetchVehicles() {
  const json = await get('/vehicles', {
    'filter[route]': routeFilter,
    include: 'stop,trip',
  })
  const index = indexIncluded(json.included)

  return json.data
    .filter((v) => v.attributes.latitude != null && v.attributes.longitude != null)
    .map((v) => {
      const a = v.attributes
      const stop = related(index, v.relationships.stop)
      const trip = related(index, v.relationships.trip)
      return {
        id: v.id,
        label: a.label,
        routeId: v.relationships.route.data?.id,
        lat: a.latitude,
        lng: a.longitude,
        bearing: a.bearing ?? 0,
        directionId: a.direction_id,
        status: a.current_status,
        speed: a.speed,
        updatedAt: a.updated_at,
        stopName: stop?.attributes.name ?? null,
        headsign: trip?.attributes.headsign ?? null,
      }
    })
}

export async function fetchAlerts() {
  const json = await get('/alerts', {
    'filter[route]': routeFilter,
    'filter[activity]': 'BOARD,EXIT,RIDE',
  })
  return json.data.map((al) => {
    const a = al.attributes
    const routes = [...new Set(a.informed_entity.map((e) => e.route).filter(Boolean))]
    return {
      id: al.id,
      header: a.header,
      description: a.description,
      effect: a.effect,
      severity: a.severity,
      lifecycle: a.lifecycle,
      cause: a.cause,
      routes,
      start: a.active_period?.[0]?.start ?? null,
      end: a.active_period?.[0]?.end ?? null,
      updatedAt: a.updated_at,
    }
  })
}

// Decodes Google's encoded polyline format (used by /shapes) into [lat, lng] pairs.
function decodePolyline(str) {
  const points = []
  let index = 0
  let lat = 0
  let lng = 0
  while (index < str.length) {
    for (const axis of ['lat', 'lng']) {
      let result = 0
      let shift = 0
      let byte
      do {
        byte = str.charCodeAt(index++) - 63
        result |= (byte & 0x1f) << shift
        shift += 5
      } while (byte >= 0x20)
      const delta = result & 1 ? ~(result >> 1) : result >> 1
      if (axis === 'lat') lat += delta
      else lng += delta
    }
    points.push([lat / 1e5, lng / 1e5])
  }
  return points
}

async function fetchPatternShapes(routeIds, extraFilter) {
  const json = await get('/route_patterns', {
    'filter[route]': routeIds.join(','),
    ...extraFilter,
    include: 'representative_trip.shape',
    'fields[route_pattern]': 'typicality',
    'fields[trip]': 'shape',
    'fields[shape]': 'polyline',
  })
  const index = indexIncluded(json.included)
  return json.data
    .filter((p) => p.attributes.typicality === 1)
    .map((p) => {
      const trip = related(index, p.relationships.representative_trip)
      const shape = trip && related(index, trip.relationships.shape)
      if (!shape) return null
      return { id: p.id, routeId: p.relationships.route.data.id, points: decodePolyline(shape.attributes.polyline) }
    })
    .filter(Boolean)
}

// The main path of each line, drawn under the vehicles. Rail lines have "canonical"
// patterns; Silver Line buses don't, so their typical (typicality 1) patterns are used instead.
export async function fetchShapes() {
  const silver = ALL_ROUTE_IDS.filter((r) => /^\d+$/.test(r))
  const rail = ALL_ROUTE_IDS.filter((r) => !silver.includes(r))
  const [railShapes, silverShapes] = await Promise.all([
    fetchPatternShapes(rail, { 'filter[canonical]': 'true' }),
    fetchPatternShapes(silver, {}),
  ])
  return [...railShapes, ...silverShapes]
}
