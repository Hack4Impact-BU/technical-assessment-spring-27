// lines.ts — groups the MBTA's ~170 routes into the handful of "lines" people think in.
// e.g. routes Green-B, Green-C, Green-D, Green-E all belong to the Green line.

export type LineId = 'Red' | 'Mattapan' | 'Orange' | 'Blue' | 'Green' | 'Silver' | 'CommuterRail' | 'Bus'

export interface LineInfo {
  id: LineId
  name: string
  color: string // official MBTA color
  textColor: string // readable text color on top of `color`
}

/** The iconic MBTA palette. Order here = order shown in filters, charts, and legends. */
export const LINES: LineInfo[] = [
  { id: 'Red', name: 'Red Line', color: '#DA291C', textColor: '#FFFFFF' },
  { id: 'Orange', name: 'Orange Line', color: '#ED8B00', textColor: '#FFFFFF' },
  { id: 'Blue', name: 'Blue Line', color: '#003DA5', textColor: '#FFFFFF' },
  { id: 'Green', name: 'Green Line', color: '#00843D', textColor: '#FFFFFF' },
  { id: 'Mattapan', name: 'Mattapan Trolley', color: '#E0665C', textColor: '#FFFFFF' },
  { id: 'Silver', name: 'Silver Line', color: '#7C878E', textColor: '#FFFFFF' },
  { id: 'CommuterRail', name: 'Commuter Rail', color: '#80276C', textColor: '#FFFFFF' },
  { id: 'Bus', name: 'Bus', color: '#FFC72C', textColor: '#1C1C1C' },
]

/** Quick lookup: LINE_BY_ID.Red → the Red Line's info. */
export const LINE_BY_ID = Object.fromEntries(LINES.map((l) => [l.id, l])) as Record<LineId, LineInfo>

/** Silver Line routes are technically buses, so we identify them by route id. */
const SILVER_ROUTE_IDS = new Set(['741', '742', '743', '746', '749', '751'])

/** Which line does a route belong to? */
export function lineForRoute(routeId: string): LineId {
  if (routeId === 'Red') return 'Red'
  if (routeId === 'Mattapan') return 'Mattapan'
  if (routeId === 'Orange') return 'Orange'
  if (routeId === 'Blue') return 'Blue'
  if (routeId.startsWith('Green')) return 'Green'
  if (routeId.startsWith('CR-')) return 'CommuterRail'
  if (SILVER_ROUTE_IDS.has(routeId)) return 'Silver'
  return 'Bus'
}

/** Lines selected by default. Buses are off because ~600 bus markers would bury the trains. */
export const DEFAULT_LINES: LineId[] = ['Red', 'Orange', 'Blue', 'Green', 'Mattapan', 'Silver', 'CommuterRail']

/** The route ids that make up each non-bus line. Used to draw shapes and to compute Chaos Scores. */
export const LINE_ROUTE_IDS: Record<Exclude<LineId, 'Bus'>, string[]> = {
  Red: ['Red'],
  Mattapan: ['Mattapan'],
  Orange: ['Orange'],
  Blue: ['Blue'],
  Green: ['Green-B', 'Green-C', 'Green-D', 'Green-E'],
  Silver: [...SILVER_ROUTE_IDS],
  CommuterRail: [
    'CR-Fairmount', 'CR-Fitchburg', 'CR-Worcester', 'CR-Franklin', 'CR-Greenbush', 'CR-Haverhill',
    'CR-Kingston', 'CR-Lowell', 'CR-Needham', 'CR-Newburyport', 'CR-Providence', 'CR-NewBedford', 'CR-Foxboro',
  ],
}
