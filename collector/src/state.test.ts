import { describe, expect, it } from 'vitest'
import { MAX_HEADWAY_SECONDS, PLATFORM } from './baselines'
import { LIVE_LOOKBACK_MS, LIVE_WINDOW_MS, lineOf, liveGaps, type LiveGaps } from './live'
import type { VehicleObservation } from './rules'
import {
  RECENT_REPORTS,
  REPASS_MS,
  STATE_VERSION,
  VEHICLE_FORGET_MS,
  apply,
  decodeReports,
  emptyState,
  encodeReports,
  parseState,
  type CollectorState,
} from './state'

const NOW = Date.parse('2026-11-28T15:00:00Z')
const min = 60_000

const obs = (over: Partial<VehicleObservation> = {}): VehicleObservation => ({
  vehicleId: 'R-1',
  updatedAt: NOW,
  retrievedAt: NOW,
  routeId: 'Red',
  directionId: 0,
  tripId: 'trip-1',
  stopId: '70061',
  lat: 42.39,
  lon: -71.14,
  bearing: 90,
  status: 'IN_TRANSIT_TO',
  ...over,
})

describe('apply: raw history and current state (07 section 5)', () => {
  it('stores a report once, however often it is fetched (H2)', () => {
    const first = apply(null, [obs()], NOW)
    expect(first.fresh).toHaveLength(1)
    const again = apply(first.state, [obs({ retrievedAt: NOW + min })], NOW + min)
    expect(again.fresh).toEqual([])
    // A repeat within one batch is also stored once.
    expect(apply(null, [obs(), obs()], NOW).fresh).toHaveLength(1)
  })

  it('stores a newer report and moves the current state forward', () => {
    const { state } = apply(null, [obs()], NOW)
    const next = apply(state, [obs({ updatedAt: NOW + 30_000, stopId: '70063' })], NOW + min)
    expect(next.fresh).toHaveLength(1)
    expect(next.state.vehicles['R-1'].current.stopId).toBe('70063')
  })

  it('keeps an older report as history but never lets it replace the current state (H4)', () => {
    const { state } = apply(null, [obs({ updatedAt: NOW })], NOW)
    const late = apply(state, [obs({ updatedAt: NOW - 30_000, stopId: '70059' })], NOW + min)
    expect(late.fresh).toHaveLength(1)
    expect(late.state.vehicles['R-1'].current.updatedAt).toBe(NOW)
    // Replaying it again stores nothing.
    expect(apply(late.state, [obs({ updatedAt: NOW - 30_000 })], NOW + 2 * min).fresh).toEqual([])
  })

  it('remembers enough source times to recognise a replayed recent batch', () => {
    let state: CollectorState | null = null
    for (let i = 0; i < RECENT_REPORTS; i++) {
      state = apply(state, [obs({ updatedAt: NOW + i * 1000 })], NOW + i * 1000).state
    }
    expect(state!.vehicles['R-1'].recent).toHaveLength(RECENT_REPORTS)
    expect(apply(state, [obs({ updatedAt: NOW })], NOW + min).fresh).toEqual([])
  })

  it('forgets vehicles not heard from in a day', () => {
    const { state } = apply(null, [obs()], NOW)
    const later = apply(state, [obs({ vehicleId: 'R-2', updatedAt: NOW + VEHICLE_FORGET_MS + min })], NOW + VEHICLE_FORGET_MS + min)
    expect(Object.keys(later.state.vehicles)).toEqual(['R-2'])
  })

  it('does not change the state it was given', () => {
    const { state } = apply(null, [obs()], NOW)
    const copy = structuredClone(state)
    apply(state, [obs({ updatedAt: NOW + 5000, stopId: '70063' })], NOW + min)
    expect(state).toEqual(copy)
  })
})

describe('apply: arrivals for live gaps (DEC-062)', () => {
  it("does not time a trip's first stop (layover), then times each new stop once", () => {
    let { state } = apply(null, [obs({ stopId: '70061' })], NOW)
    expect(state.arrivals).toEqual({})
    state = apply(state, [obs({ updatedAt: NOW + 60_000, stopId: '70063' })], NOW + min).state
    state = apply(state, [obs({ updatedAt: NOW + 90_000, stopId: '70063' })], NOW + 2 * min).state
    expect(state.arrivals).toEqual({ 'Red|0|70063': [NOW + 60_000] })
  })

  it('leaves out terminal tracks, non-revenue trips and other routes', () => {
    let { state } = apply(
      null,
      [obs({ vehicleId: 'a' }), obs({ vehicleId: 'b', tripId: 'NONREV-1' }), obs({ vehicleId: 'c', tripId: 'm', routeId: 'Mattapan' })],
      NOW,
    )
    state = apply(
      state,
      [
        obs({ vehicleId: 'a', updatedAt: NOW + 1000, stopId: 'Alewife-01' }),
        obs({ vehicleId: 'b', tripId: 'NONREV-1', updatedAt: NOW + 1000, stopId: '70063' }),
        obs({ vehicleId: 'c', tripId: 'm', routeId: 'Mattapan', updatedAt: NOW + 1000, stopId: '70263' }),
      ],
      NOW + min,
    ).state
    expect(state.arrivals).toEqual({})
  })

  it('combines Green branches at a shared stop', () => {
    let { state } = apply(
      null,
      [obs({ vehicleId: 'b', tripId: 'b', routeId: 'Green-B' }), obs({ vehicleId: 'd', tripId: 'd', routeId: 'Green-D' })],
      NOW,
    )
    state = apply(
      state,
      [
        obs({ vehicleId: 'b', tripId: 'b', routeId: 'Green-B', updatedAt: NOW + 1000, stopId: '70200' }),
        obs({ vehicleId: 'd', tripId: 'd', routeId: 'Green-D', updatedAt: NOW + 2000, stopId: '70200' }),
      ],
      NOW + min,
    ).state
    expect(state.arrivals).toEqual({ 'Green|0|70200': [NOW + 1000, NOW + 2000] })
  })

  // The four cases below were all seen in production data on November 28 (10, section 15).
  const run = (sightings: Partial<VehicleObservation>[][]) => {
    let state: CollectorState | null = null
    sightings.forEach((batch, i) => {
      state = apply(state, batch.map((o) => obs(o)), NOW + i * min).state
    })
    return state!.arrivals
  }

  it('times the two cars of a coupled train once (G-10106 and G-10102)', () => {
    const arrivals = run([
      [{ vehicleId: 'a' }, { vehicleId: 'b' }],
      [
        { vehicleId: 'a', updatedAt: NOW + 60_000, stopId: '70063' },
        { vehicleId: 'b', updatedAt: NOW + 65_000, stopId: '70063' },
      ],
      [{ vehicleId: 'b', updatedAt: NOW + 70_000, stopId: '70063' }],
    ])
    expect(arrivals).toEqual({ 'Red|0|70063': [NOW + 60_000] })
  })

  it('times a train once when its branch label flips at a stop (Green-B / Green-C)', () => {
    const arrivals = run([
      [{ routeId: 'Green-B', stopId: '70200' }],
      [{ routeId: 'Green-B', updatedAt: NOW + 60_000, stopId: '70201' }],
      [{ routeId: 'Green-C', updatedAt: NOW + 120_000, stopId: '70201' }],
    ])
    expect(arrivals).toEqual({ 'Green|0|70201': [NOW + 60_000] })
  })

  it('times a train held at a platform once, however long it is held', () => {
    const held = Array.from({ length: 15 }, (_, i) => [{ updatedAt: NOW + (i + 1) * 60_000, stopId: '70063' }])
    expect(run([[{}], ...held])).toEqual({ 'Red|0|70063': [NOW + 60_000] })
  })

  it("times a reused trip id's second run, but not that run's layover (G-10024, then G-10092)", () => {
    const later = NOW + REPASS_MS + 5 * min
    const arrivals = run([
      [{ vehicleId: 'first', stopId: '70161' }],
      [{ vehicleId: 'first', updatedAt: NOW + 60_000, stopId: '70162' }],
      [{ vehicleId: 'second', updatedAt: later, stopId: '70161' }],
      [{ vehicleId: 'second', updatedAt: later + 60_000, stopId: '70162' }],
    ])
    expect(arrivals).toEqual({ 'Red|0|70162': [NOW + 60_000, later + 60_000] })
  })

  it('never measures across a collection gap: live arrivals start again after one', () => {
    let { state } = apply(null, [obs()], NOW)
    state = apply(state, [obs({ updatedAt: NOW + 1000, stopId: '70063' })], NOW + min).state
    expect(Object.keys(state.arrivals)).toHaveLength(1)
    // Two minutes later: one missed run is not a gap.
    expect(apply(state, [], NOW + 3 * min).state.arrivals).toEqual(state.arrivals)
    // Twenty minutes later: a gap. The train is seen afresh (its stop not timed) and
    // nothing from before is kept, yet raw history and current state carry on.
    const after = apply(state, [obs({ updatedAt: NOW + 20 * min, stopId: '70065' })], NOW + 21 * min)
    expect(after.state.arrivals).toEqual({})
    expect(after.fresh).toHaveLength(1)
    expect(after.state.vehicles['R-1'].current.stopId).toBe('70065')
  })

  it('keeps two hours of arrivals and trips, no more', () => {
    let { state } = apply(null, [obs()], NOW)
    state = apply(state, [obs({ updatedAt: NOW + 1000, stopId: '70063' })], NOW + min).state
    const later = apply(state, [], NOW + LIVE_LOOKBACK_MS + 2 * min).state
    expect(later.arrivals).toEqual({})
    expect(later.trips).toEqual({})
  })
})

describe('stored form', () => {
  it('reports survive the round trip through a stored batch', () => {
    const reports = [obs(), obs({ vehicleId: 'G-1', routeId: 'Green-E', directionId: null, tripId: null, stopId: null, bearing: null, status: null })]
    expect(decodeReports(encodeReports(reports), NOW)).toEqual(reports)
  })

  it('a state is read back as written; another version or junk is not', () => {
    const { state } = apply(null, [obs()], NOW)
    expect(parseState(JSON.stringify(state))).toEqual(state)
    expect(parseState(JSON.stringify({ ...state, version: STATE_VERSION + 1 }))).toBeNull()
    expect(parseState('{')).toBeNull()
    expect(parseState(null)).toBeNull()
    expect(parseState(JSON.stringify(emptyState(NOW)))).toEqual(emptyState(NOW))
  })

  it('replaying stored batches rebuilds the same state as running live', () => {
    const runs = simulate(1).runs
    let live: CollectorState | null = null
    const stored: { at: number; text: string }[] = []
    for (const r of runs) {
      const out = apply(live, r.reports, r.at)
      live = out.state
      if (out.fresh.length) stored.push({ at: r.at, text: encodeReports(out.fresh) })
    }
    let rebuilt: CollectorState | null = null
    for (const b of stored) rebuilt = apply(rebuilt, decodeReports(b.text, b.at), b.at).state
    rebuilt = apply(rebuilt, [], live!.asOf).state
    expect(liveGaps(rebuilt.arrivals, live!.asOf)).toEqual(liveGaps(live!.arrivals, live!.asOf))
  })
})

// ---------------------------------------------------------------------------------------
// Equivalence with the method the state replaced (DEC-064). The reference below is the
// step e code as shipped in commit 78f9361: SQL took MIN(updated_at) per route, direction,
// stop and trip over the last two hours of raw positions, then this function.

interface FirstSeen {
  line: string
  directionId: 0 | 1
  stopId: string
  tripId: string
  at: number
}

function referenceGaps(rows: FirstSeen[], asOf: number): LiveGaps[] {
  const origin = new Map<string, number>()
  for (const r of rows) origin.set(r.tripId, Math.min(origin.get(r.tripId) ?? Infinity, r.at))
  const stops = new Map<string, number[]>()
  for (const r of rows) {
    if (!PLATFORM.test(r.stopId) || r.at === origin.get(r.tripId)) continue
    const key = `${r.line}|${r.directionId}|${r.stopId}`
    const times = stops.get(key) ?? stops.set(key, []).get(key)!
    times.push(r.at)
  }
  const out = new Map<string, LiveGaps>()
  for (const [key, times] of stops) {
    const [line, dir] = key.split('|')
    const gk = `${line}|${dir}`
    const group = out.get(gk) ?? out.set(gk, { line: line as never, directionId: Number(dir) as 0 | 1, gaps: [], open: [] }).get(gk)!
    times.sort((a, b) => a - b)
    for (let i = 1; i < times.length; i++) {
      if (times[i] < asOf - LIVE_WINDOW_MS) continue
      const gap = Math.round((times[i] - times[i - 1]) / 1000)
      if (gap > 0 && gap <= MAX_HEADWAY_SECONDS) group.gaps.push(gap)
    }
    const open = Math.round((asOf - times[times.length - 1]) / 1000)
    if (open > 0 && open <= MAX_HEADWAY_SECONDS) group.open.push(open)
  }
  return [...out.values()].sort((a, b) => a.line.localeCompare(b.line) || a.directionId - b.directionId)
}

/** The old SQL, over every report kept (deduplicated by vehicle and source time). */
function referenceFromRaw(all: VehicleObservation[], asOf: number): LiveGaps[] {
  const first = new Map<string, FirstSeen>()
  for (const o of all) {
    if (o.updatedAt <= asOf - LIVE_LOOKBACK_MS || o.updatedAt > asOf) continue
    if (!o.stopId || !o.tripId || (o.directionId !== 0 && o.directionId !== 1) || o.tripId.startsWith('NONREV')) continue
    const line = lineOf(o.routeId)
    if (!line) continue
    const key = `${o.routeId}|${o.directionId}|${o.stopId}|${o.tripId}`
    const prev = first.get(key)
    if (!prev || o.updatedAt < prev.at) first.set(key, { line, directionId: o.directionId, stopId: o.stopId, tripId: o.tripId, at: o.updatedAt })
  }
  return referenceGaps([...first.values()], asOf)
}

/** A deterministic pseudo-random stream, so a failure can be reproduced. */
function rng(seed: number) {
  let s = seed
  return () => ((s = (s * 1103515245 + 12345) % 2 ** 31) / 2 ** 31)
}

/**
 * Three hours of made-up service on three lines, reported once a minute as the MBTA does:
 * trains wait at their first stop (a terminal track, or a platform), run through numbered
 * platforms (Green branches share them), and report a source time up to 50 s before each collection. Some minutes are
 * missed (one at a time), and some reports are repeated unchanged.
 */
function simulate(seed: number) {
  const r = rng(seed)
  const start = NOW - 3 * 3600_000
  const lines = [
    { routes: ['Red'], stops: ['Alewife-01', '70061', '70063', '70065', '70067', '70069', '70071'] },
    { routes: ['Green-B', 'Green-D'], stops: ['Lechmere-01', '70200', '70201', '70202', '70203'] },
    // Starts at a numbered platform, as Orange does at Oak Grove (70036).
    { routes: ['Orange'], stops: ['70036', '70034', '70032', '70030', '70028'] },
  ]
  type Train = { id: string; trip: string; route: string; dir: 0 | 1; stops: string[]; at: number; idx: number; next: number; last?: VehicleObservation }
  const trains: Train[] = []
  let n = 0
  for (const line of lines) {
    for (const dir of [0, 1] as const) {
      for (let t = start; t < NOW; t += (3 + Math.floor(r() * 10)) * min) {
        n++
        trains.push({
          id: `v${n}`,
          trip: `trip${n}`,
          route: line.routes[n % line.routes.length],
          dir,
          stops: line.stops,
          at: t,
          idx: 0,
          next: t + (2 + Math.floor(r() * 12)) * min, // layover at the terminal
        })
      }
    }
  }
  const runs: { at: number; reports: VehicleObservation[] }[] = []
  for (let m = start; m <= NOW; m += min) {
    const reports: VehicleObservation[] = []
    for (const tr of trains) {
      if (tr.at > m || tr.idx >= tr.stops.length) continue
      while (tr.next <= m && tr.idx < tr.stops.length) {
        tr.idx++
        tr.next += (1 + Math.floor(r() * 3)) * min
      }
      if (tr.idx >= tr.stops.length) continue
      const repeat = tr.last && r() < 0.2
      const o: VehicleObservation = repeat
        ? { ...tr.last!, retrievedAt: m }
        : {
            vehicleId: tr.id,
            updatedAt: m - Math.floor(r() * 50_000),
            retrievedAt: m,
            routeId: tr.route,
            directionId: tr.dir,
            tripId: tr.trip,
            stopId: tr.stops[tr.idx],
            lat: 42.36,
            lon: -71.06,
            bearing: null,
            status: 'IN_TRANSIT_TO',
          }
      if (tr.last && o.updatedAt < tr.last.updatedAt) continue
      tr.last = o
      reports.push(o)
    }
    // A missed run now and then, never two in a row (that is a collection gap, tested above).
    if (r() < 0.03 && runs.at(-1)?.at === m - min) continue
    runs.push({ at: m, reports })
  }
  return { runs }
}

describe('equivalence with the method it replaced', () => {
  it.each([1, 2, 3, 4, 5, 6, 7, 8])('same live gaps as the old SQL on simulated service (seed %i)', (seed) => {
    const { runs } = simulate(seed)
    let state: CollectorState | null = null
    const kept: VehicleObservation[] = []
    let checks = 0
    for (const run of runs) {
      const out = apply(state, run.reports, run.at)
      state = out.state
      kept.push(...out.fresh)
      // Check at several points, not only the end.
      if ((run.at - NOW) % (20 * min) === 0 && run.at >= NOW - 90 * min) {
        const sort = (gs: LiveGaps[]) => gs.map((g) => ({ ...g, gaps: [...g.gaps].sort(), open: [...g.open].sort() }))
        const ours = sort(liveGaps(state.arrivals, run.at))
        expect(ours.length).toBeGreaterThan(0)
        expect(ours).toEqual(sort(referenceFromRaw(kept, run.at)))
        checks++
      }
    }
    expect(checks).toBeGreaterThanOrEqual(3)
  })
})
