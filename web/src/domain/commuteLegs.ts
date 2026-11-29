import type { PredictionsDocument } from '../api/mbtaTypes'
import type { Commute, CommuteDeparture } from './commute'

// A commute that changes trains (DEC-065), as a chain of single-route legs. Each leg is an
// ordinary one-route commute, so everything built for those (departures, branches, short
// trips, alerts, scores, the map) works on each leg unchanged.

/** One leg, as a single-route commute, with the minutes to change onto it (0 for the first). */
export interface CommuteLeg {
  commute: Commute
  changeMin: number
}

/**
 * The legs of a commute, in order. Later legs board where the one before gets off; they
 * have no walk or buffer of their own (the walk is to the first station only).
 */
export function legsOf(commute: Commute): CommuteLeg[] {
  const legs: CommuteLeg[] = [{ commute: { ...commute, transfers: undefined }, changeMin: 0 }]
  for (const [i, t] of (commute.transfers ?? []).entries()) {
    const before = legs[legs.length - 1].commute
    if (!before.destinationId || !before.destinationName) break
    legs.push({
      changeMin: t.changeMin,
      commute: {
        id: `${commute.id}#${i + 1}`,
        name: commute.name,
        stationId: before.destinationId,
        stationName: before.destinationName,
        routeId: t.routeId,
        directionId: t.directionId,
        destinationId: t.destinationId,
        destinationName: t.destinationName,
        walkMin: 0,
        bufferMin: 0,
      },
    })
  }
  return legs
}

/** Where the whole commute ends: the last leg's stop, if it has one. */
export function finalDestination(commute: Commute): { id: string; name: string } | null {
  const last = legsOf(commute).at(-1)!.commute
  return last.destinationId && last.destinationName
    ? { id: last.destinationId, name: last.destinationName }
    : null
}

/**
 * When each trip is expected to reach a station, from /predictions there: the arrival
 * time, or the departure time when no arrival is given (the MBTA leaves out the arrival
 * at a trip's first stop). A trip ending there has an arrival and no departure; it counts.
 */
export function parseArrivals(doc: PredictionsDocument): Map<string, number> {
  const out = new Map<string, number>()
  for (const p of doc.data ?? []) {
    const a = p.attributes ?? {}
    if (a.schedule_relationship === 'SKIPPED' || a.schedule_relationship === 'CANCELLED') continue
    const tripId = p.relationships?.trip?.data?.id
    const at = Date.parse(a.arrival_time ?? a.departure_time ?? '')
    if (!tripId || !Number.isFinite(at)) continue
    out.set(tripId, Math.min(out.get(tripId) ?? Infinity, at))
  }
  return out
}

/** How a chosen train connects onto the next leg. */
export interface Connection {
  /** When the train is expected at the change station; null when no prediction names it. */
  arrivesAt: number | null
  /** The first train of the next leg the rider can make, allowing the change time. */
  next: CommuteDeparture | null
  /** Minutes between being on the platform and that train leaving. */
  spareMin: number | null
}

/**
 * The connection from one train onto the next leg. The arrival comes from the MBTA's
 * prediction for that very trip at the change station; a timetable train carries a
 * different trip id from live ones, so it gets no arrival, and no connection is guessed.
 */
export function connect(
  train: CommuteDeparture,
  arrivals: ReadonlyMap<string, number>,
  nextLeg: readonly CommuteDeparture[],
  changeMin: number,
): Connection {
  const arrivesAt = train.source === 'live' ? (arrivals.get(train.tripId) ?? null) : null
  if (arrivesAt === null) return { arrivesAt, next: null, spareMin: null }
  const ready = arrivesAt + changeMin * 60_000
  const next = [...nextLeg].sort((a, b) => a.at - b.at).find((d) => d.at >= ready) ?? null
  return {
    arrivesAt,
    next,
    spareMin: next ? Math.floor((next.at - ready) / 60_000) : null,
  }
}

/**
 * The trains a rider would take on each leg, starting from the train recommended on the
 * first: each connection picks the next leg's train, whose arrival at the next change
 * picks the one after. Stops at the first leg whose connection cannot be worked out.
 */
export function chainConnections(
  first: CommuteDeparture | null,
  legs: readonly {
    departures: readonly CommuteDeparture[]
    /** Arrivals of the previous leg's trains at this leg's station. */
    arrivals: ReadonlyMap<string, number>
    changeMin: number
  }[],
): Connection[] {
  const out: Connection[] = []
  let train = first
  for (const leg of legs) {
    if (!train) break
    const c = connect(train, leg.arrivals, leg.departures, leg.changeMin)
    out.push(c)
    train = c.next
  }
  return out
}
