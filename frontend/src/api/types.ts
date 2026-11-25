// types.ts — the shapes of data in our app.
//
// The MBTA API uses the "JSON:API" format. Every object ("resource") looks like:
//   { id, type, attributes: {...the actual data...}, relationships: {...links to other objects...} }
// We describe that raw format first, then define simpler "app" types that our
// components actually use. mbta.ts converts raw → app types.

// ---------- Raw JSON:API shapes ----------

/** A pointer to another resource, e.g. { id: "Red", type: "route" }. */
export interface ResourceRef {
  id: string
  type: string
}

/** One JSON:API resource. `A` is a "generic": the type of its attributes. */
export interface JsonApiResource<A> {
  id: string
  type: string
  attributes: A
  relationships?: Record<string, { data: ResourceRef | ResourceRef[] | null }>
}

/** A JSON:API response containing a list (`data`) plus optional `included` related resources. */
export interface JsonApiList<A> {
  data: JsonApiResource<A>[]
  included?: JsonApiResource<Record<string, unknown>>[]
}

// ---------- App types (what our components use) ----------

/** The MBTA's vehicle status values. */
export type VehicleStatus = 'INCOMING_AT' | 'STOPPED_AT' | 'IN_TRANSIT_TO'

export interface Vehicle {
  id: string
  label: string // the car number(s) painted on the train/bus
  latitude: number
  longitude: number
  bearing: number // compass direction in degrees (0 = north, 90 = east)
  speed: number | null // meters per second (often null)
  currentStatus: VehicleStatus
  directionId: 0 | 1 // index into the route's directionNames
  updatedAt: string
  routeId: string
  stopId: string | null // the stop it's at or heading to
  tripId: string | null
}

export interface Route {
  id: string
  longName: string
  shortName: string
  color: string // hex without "#", e.g. "DA291C"
  type: number // 0 light rail, 1 subway, 2 commuter rail, 3 bus
  directionNames: string[] // e.g. ["South", "North"]
  directionDestinations: string[] // e.g. ["Ashmont/Braintree", "Alewife"]
  sortOrder: number
}

export interface Alert {
  id: string
  header: string // one-line summary
  description: string | null
  effect: string // e.g. "DELAY", "SHUTTLE", "SUSPENSION"
  severity: number // 0 (minor) – 10 (severe)
  cause: string
  lifecycle: string // "NEW", "ONGOING", "UPCOMING", …
  serviceEffect: string
  updatedAt: string
  routeIds: string[] // every route this alert mentions
  activeUntil: string | null // end of the current active period, if known
}

export interface Station {
  id: string // e.g. "place-pktrm" (Park Street)
  name: string
  latitude: number
  longitude: number
  municipality: string
}

export interface Prediction {
  id: string
  time: string // arrival time if known, otherwise departure time
  directionId: 0 | 1
  routeId: string
  stationId: string // the parent station (so we can group by saved stop)
  headsign: string // where the train is going, e.g. "Alewife"
  status: string | null // MBTA's own text, e.g. "Boarding", "Stopped 2 stops away"
}
