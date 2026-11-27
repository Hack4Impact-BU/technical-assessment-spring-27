// Line groups shown in the app. Each group maps to one or more MBTA route ids.
// `color` is the MBTA brand color, lightened where needed (Blue, Green, Silver) so it
// stays readable on the dark map and charts; checked for contrast and colorblind separation.
export const LINES = [
  { id: 'red', label: 'Red', color: '#DA291C', routes: ['Red'] },
  { id: 'mattapan', label: 'Mattapan', color: '#DA291C', routes: ['Mattapan'] },
  { id: 'orange', label: 'Orange', color: '#ED8B00', routes: ['Orange'] },
  { id: 'blue', label: 'Blue', color: '#3A75E0', routes: ['Blue'] },
  { id: 'green', label: 'Green', color: '#00A651', routes: ['Green-B', 'Green-C', 'Green-D', 'Green-E'] },
  { id: 'silver', label: 'Silver', color: '#9AA5AD', routes: ['741', '742', '743', '746', '749', '751'] },
]

export const CHART_COLORS = Object.fromEntries(LINES.map((l) => [l.id, l.color]))

export const ALL_ROUTE_IDS = LINES.flatMap((l) => l.routes)

const routeToLine = Object.fromEntries(LINES.flatMap((l) => l.routes.map((r) => [r, l])))

export function lineForRoute(routeId) {
  return routeToLine[routeId]
}

export const BOSTON_CENTER = [42.3555, -71.0765]

// Human-friendly text for the vehicle `current_status` field.
export const STATUS_TEXT = {
  STOPPED_AT: 'Stopped at',
  INCOMING_AT: 'Arriving at',
  IN_TRANSIT_TO: 'Heading to',
}
