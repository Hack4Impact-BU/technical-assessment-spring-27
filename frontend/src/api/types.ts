// types.ts — the shapes of data in our app.
// The MBTA API uses the "JSON:API" format, where every object looks like
//   { id, type, attributes: {...the data...}, relationships: {...links to other objects...} }
// mbta.ts converts that raw format into the simpler types below, which our components use.

/** One raw JSON:API object. `A` is a "generic": the type of its attributes. */
export interface Resource<A = Record<string, unknown>> {
  id: string
  type: string
  attributes: A
  relationships?: Record<string, { data?: { id: string } | null }>
}

/** A raw JSON:API list response (+ related objects in `included` if we asked for them). */
export interface ListResponse<A> {
  data: Resource<A>[]
  included?: Resource[]
}

export type VehicleStatus = 'INCOMING_AT' | 'STOPPED_AT' | 'IN_TRANSIT_TO'

export interface Vehicle {
  id: string
  label: string // car number painted on the train/bus
  latitude: number
  longitude: number
  bearing: number // compass heading in degrees (0 = north, 90 = east)
  speed: number | null // meters per second (often missing)
  currentStatus: VehicleStatus
  directionId: 0 | 1 // index into the route's directionNames
  routeId: string
  stopId: string | null // the stop it's at or heading to
  tripId: string | null
}

export interface Route {
  id: string
  longName: string // "Red Line", "Green Line D"
  shortName: string // bus number, e.g. "57"
  type: number // 0 light rail, 1 subway, 2 commuter rail, 3 bus
  directionNames: string[] // ["South", "North"]
  directionDestinations: string[] // ["Ashmont/Braintree", "Alewife"]
}

export interface Alert {
  id: string
  header: string // one-line summary
  description: string | null
  effect: string // "DELAY", "SHUTTLE", "SUSPENSION", …
  severity: number // 0 (minor) – 10 (severe)
  cause: string
  updatedAt: string
  routeIds: string[] // every route this alert mentions (empty = systemwide)
  activeUntil: string | null
}

export interface Station {
  id: string // "place-pktrm" = Park Street
  name: string
  municipality: string
}

export interface Prediction {
  id: string
  time: string // predicted arrival (or departure) time
  routeId: string
  stationId: string // parent station, so we can group by saved station
  headsign: string // destination, e.g. "Alewife"
  status: string | null // MBTA's own text, e.g. "Boarding"
}
