// The collector's working state (DEC-064), kept in one database row and advanced by each
// run, so a run writes a handful of rows instead of one per train report. Plain functions,
// no I/O. Two jobs:
//  - which reports are new (stored once, 07 section 5) and each vehicle's current state,
//    which only moves forward in source time;
//  - when each train reached each stop over the last two hours, for live gaps (DEC-062).

import { PLATFORM } from './baselines'
import { LIVE_LOOKBACK_MS, lineOf } from './live'
import { GAP_AFTER_MS, replacesCurrent, type VehicleObservation } from './rules'

/** Bumped when the shape changes; a state of another version is rebuilt, never misread. */
export const STATE_VERSION = 2
/**
 * Source times remembered per vehicle to recognise a repeat. The MBTA sends the latest
 * report each minute, so a repeat is nearly always one of the last few.
 */
export const RECENT_REPORTS = 10
/** A vehicle not heard from in a day is out of service; its entry is dropped. */
export const VEHICLE_FORGET_MS = 24 * 3600_000
/**
 * A trip named at a stop it has not been reported at for this long is passing it again:
 * the MBTA sometimes reuses a trip id for a second run (seen on Green-D, November 28). Any
 * shorter and it is the same pass: a train held at the platform, the second car of a
 * coupled train, or a branch label flipping (Green-B / Green-C) at the same stop.
 */
export const REPASS_MS = 10 * 60_000

export interface VehicleState {
  current: VehicleObservation
  /** Its most recent source times, newest last. */
  recent: number[]
}

export interface TripState {
  /** Latest source time the trip was reported. */
  seen: number
  /** The vehicle that last reported it. */
  vehicle: string
  /** Each stop it has been reported at, with the latest source time it was named there. */
  stops: Record<string, number>
}

export interface CollectorState {
  version: typeof STATE_VERSION
  /** The run this state reflects (epoch ms of the collection). */
  asOf: number
  vehicles: Record<string, VehicleState>
  trips: Record<string, TripState>
  /** Per "line|direction|stop": source times trains reached it, ascending, last two hours. */
  arrivals: Record<string, number[]>
}

export function emptyState(asOf = 0): CollectorState {
  return { version: STATE_VERSION, asOf, vehicles: {}, trips: {}, arrivals: {} }
}

/** A stored state, or null when it is missing, unreadable or another version. */
export function parseState(text: string | null | undefined): CollectorState | null {
  if (!text) return null
  try {
    const s = JSON.parse(text) as Partial<CollectorState>
    if (s?.version !== STATE_VERSION || typeof s.asOf !== 'number') return null
    if (!s.vehicles || !s.trips || !s.arrivals) return null
    return s as CollectorState
  } catch {
    return null
  }
}

/**
 * One run's reports applied to the state. Returns the new state and the reports to store
 * as raw history: those not seen before. A report older than the stored one is still new
 * history (stored) but does not replace the current state (07 section 5, H4).
 */
export function apply(
  prev: CollectorState | null,
  observations: readonly VehicleObservation[],
  asOf: number,
): { state: CollectorState; fresh: VehicleObservation[] } {
  const state: CollectorState = prev ? structuredClone(prev) : emptyState(asOf)
  // After a collection gap, trains seen before it are not compared with trains after it:
  // the time between would be the outage, not a wait (07 section 5: never measure across
  // a gap). Live gaps start again from nothing and stay too few to use for a while.
  if (asOf - state.asOf > GAP_AFTER_MS) {
    state.trips = {}
    state.arrivals = {}
  }
  state.asOf = Math.max(state.asOf, asOf)
  const fresh: VehicleObservation[] = []

  for (const o of [...observations].sort((a, b) => a.updatedAt - b.updatedAt)) {
    const v = state.vehicles[o.vehicleId]
    if (v?.recent.includes(o.updatedAt)) continue // a repeat: stored once already
    fresh.push(o)
    if (!v) {
      state.vehicles[o.vehicleId] = { current: o, recent: [o.updatedAt] }
    } else {
      if (replacesCurrent(v.current.updatedAt, o.updatedAt)) v.current = o
      v.recent = [...v.recent, o.updatedAt].sort((a, b) => a - b).slice(-RECENT_REPORTS)
    }
    recordArrival(state, o)
  }

  // Forget what is too old to matter.
  for (const [id, v] of Object.entries(state.vehicles)) {
    if (v.current.updatedAt < state.asOf - VEHICLE_FORGET_MS) delete state.vehicles[id]
  }
  const since = state.asOf - LIVE_LOOKBACK_MS
  for (const [id, t] of Object.entries(state.trips)) if (t.seen <= since) delete state.trips[id]
  for (const [key, times] of Object.entries(state.arrivals)) {
    const kept = times.filter((t) => t > since)
    if (kept.length) state.arrivals[key] = kept
    else delete state.arrivals[key]
  }
  return { state, fresh }
}

/**
 * A trip is timed at a stop by the first report naming it, as the live gaps have always
 * been measured (DEC-062); repeats within REPASS_MS are the same pass. A trip's first stop
 * is not timed: it waits there on layover, so when it was first reported says nothing
 * about when it left. The same goes for the first stop of a reused trip id's second run,
 * when another vehicle runs it. Terminal tracks ("Alewife-01") each see every other
 * train, so they are not timed either.
 */
function recordArrival(state: CollectorState, o: VehicleObservation) {
  const line = lineOf(o.routeId)
  if (!line || !o.tripId || !o.stopId || o.tripId.startsWith('NONREV')) return
  if (o.directionId !== 0 && o.directionId !== 1) return
  const trip = state.trips[o.tripId]
  if (!trip) {
    state.trips[o.tripId] = { seen: o.updatedAt, vehicle: o.vehicleId, stops: { [o.stopId]: o.updatedAt } }
    return
  }
  const last = trip.stops[o.stopId]
  const otherVehicle = o.vehicleId !== trip.vehicle
  trip.seen = Math.max(trip.seen, o.updatedAt)
  trip.vehicle = o.vehicleId
  trip.stops[o.stopId] = Math.max(last ?? -Infinity, o.updatedAt)
  if (last !== undefined && o.updatedAt - last < REPASS_MS) return // the same pass
  if (last !== undefined && otherVehicle) return // a reused trip id's new run: its layover
  if (!PLATFORM.test(o.stopId)) return
  const key = `${line}|${o.directionId}|${o.stopId}`
  const times = state.arrivals[key] ?? (state.arrivals[key] = [])
  times.push(o.updatedAt)
  times.sort((a, b) => a - b)
}

/**
 * Raw history is stored as one row per run: its new reports as a JSON array of tuples, in
 * this column order (the view position_reports expands them back into rows).
 */
export const REPORT_COLUMNS = [
  'vehicle_id',
  'updated_at',
  'route_id',
  'direction_id',
  'trip_id',
  'stop_id',
  'lat',
  'lon',
  'bearing',
  'status',
] as const

type ReportTuple = [
  string,
  number,
  string,
  number | null,
  string | null,
  string | null,
  number,
  number,
  number | null,
  string | null,
]

export function encodeReports(reports: readonly VehicleObservation[]): string {
  return JSON.stringify(
    reports.map((o): ReportTuple => [
      o.vehicleId,
      o.updatedAt,
      o.routeId,
      o.directionId,
      o.tripId,
      o.stopId,
      o.lat,
      o.lon,
      o.bearing,
      o.status,
    ]),
  )
}

export function decodeReports(text: string, retrievedAt: number): VehicleObservation[] {
  return (JSON.parse(text) as ReportTuple[]).map(
    ([vehicleId, updatedAt, routeId, directionId, tripId, stopId, lat, lon, bearing, status]) => ({
      vehicleId,
      updatedAt,
      retrievedAt,
      routeId,
      directionId,
      tripId,
      stopId,
      lat,
      lon,
      bearing,
      status,
    }),
  )
}
