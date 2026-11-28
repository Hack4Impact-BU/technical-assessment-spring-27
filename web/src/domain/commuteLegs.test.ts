import { describe, expect, it } from 'vitest'
import type { PredictionsDocument } from '../api/mbtaTypes'
import { journeyRelevance } from './alertRelevance'
import {
  createCommute,
  parseCommutes,
  reverseCommute,
  serializeCommutes,
  type Commute,
  type CommuteDeparture,
} from './commute'
import { chainConnections, connect, finalDestination, legsOf, parseArrivals } from './commuteLegs'
import type { LineAlert } from './lineStatus'

const MIN = 60_000
const NOW = Date.parse('2026-11-28T08:00:00-05:00')

// Kendall/MIT -> Park Street on the Red Line, then the Green Line B branch to Blandford
// Street (DEC-065).
const toBlandford: Commute = {
  id: 'c1',
  name: 'Class',
  stationId: 'place-knncl',
  stationName: 'Kendall/MIT',
  routeId: 'Red',
  directionId: 0,
  destinationId: 'place-pktrm',
  destinationName: 'Park Street',
  walkMin: 6,
  bufferMin: 2,
  transfers: [
    {
      routeId: 'Green-B',
      directionId: 0,
      destinationId: 'place-bland',
      destinationName: 'Blandford Street',
      changeMin: 3,
    },
  ],
}

// Two changes: Wonderland -> State (Blue), State -> Downtown Crossing (Orange),
// Downtown Crossing -> South Station (Red).
const twoChanges: Commute = {
  id: 'c2',
  name: 'Office',
  stationId: 'place-wondl',
  stationName: 'Wonderland',
  routeId: 'Blue',
  directionId: 0,
  destinationId: 'place-state',
  destinationName: 'State',
  walkMin: 4,
  bufferMin: 1,
  transfers: [
    {
      routeId: 'Orange',
      directionId: 0,
      destinationId: 'place-dwnxg',
      destinationName: 'Downtown Crossing',
      changeMin: 4,
    },
    {
      routeId: 'Red',
      directionId: 0,
      destinationId: 'place-sstat',
      destinationName: 'South Station',
      changeMin: 2,
    },
  ],
}

const train = (
  tripId: string,
  minutes: number,
  source: 'live' | 'scheduled' = 'live',
): CommuteDeparture => ({
  tripId,
  line: 'Green',
  routeId: 'Green-B',
  branch: 'B',
  headsign: 'Boston College',
  at: NOW + minutes * MIN,
  source,
})

describe('legsOf', () => {
  it('a commute without changes is one leg, itself', () => {
    const { transfers: _ignored, ...plain } = toBlandford
    expect(legsOf(plain)).toEqual([{ commute: { ...plain, transfers: undefined }, changeMin: 0 }])
  })

  it('each later leg boards where the one before gets off, with no walk of its own', () => {
    const legs = legsOf(twoChanges)
    expect(
      legs.map((l) => [l.commute.stationName, l.commute.routeId, l.commute.destinationName]),
    ).toEqual([
      ['Wonderland', 'Blue', 'State'],
      ['State', 'Orange', 'Downtown Crossing'],
      ['Downtown Crossing', 'Red', 'South Station'],
    ])
    expect(legs.map((l) => l.changeMin)).toEqual([0, 4, 2])
    expect(legs[0].commute.walkMin).toBe(4)
    expect(legs.slice(1).map((l) => [l.commute.walkMin, l.commute.bufferMin])).toEqual([
      [0, 0],
      [0, 0],
    ])
    expect(new Set(legs.map((l) => l.commute.id)).size).toBe(3)
    expect(finalDestination(twoChanges)?.name).toBe('South Station')
  })
})

describe('saving commutes with changes', () => {
  it('survives a reload, and older saved commutes (no changes field) still load', () => {
    const { transfers: _ignored, ...rest } = toBlandford
    const old = { ...rest, id: 'c-old' }
    const stored = serializeCommutes([toBlandford, old])
    expect(parseCommutes(stored)).toEqual([toBlandford, old])
  })

  it('drops a stored commute whose changes are malformed, never half-reads it', () => {
    const bad = (transfers: unknown, extra: Partial<Commute> = {}) =>
      parseCommutes(JSON.stringify([{ ...toBlandford, ...extra, transfers }]))
    expect(bad([{ ...toBlandford.transfers![0], routeId: 'Bus-1' }])).toEqual([])
    expect(bad([{ ...toBlandford.transfers![0], directionId: 2 }])).toEqual([])
    expect(bad([{ ...toBlandford.transfers![0], destinationId: '' }])).toEqual([])
    expect(bad([{ ...toBlandford.transfers![0], changeMin: 99 }])).toEqual([])
    expect(bad('nope')).toEqual([])
    expect(bad([1, 2, 3])).toEqual([])
    // A change needs a first stop to change at.
    expect(bad(toBlandford.transfers, { destinationId: null, destinationName: null })).toEqual([])
  })

  it('createCommute explains what is missing', () => {
    const { id: _id, ...input } = toBlandford
    expect(createCommute(input, 'x').ok).toBe(true)
    const noFirstStop = createCommute({ ...input, destinationId: null, destinationName: null }, 'x')
    expect(noFirstStop).toEqual({
      ok: false,
      error: 'Choose where you get off the first train, to change there.',
    })
    const sameStop = createCommute(
      { ...input, transfers: [{ ...input.transfers![0], destinationId: 'place-pktrm' }] },
      'x',
    )
    expect(sameStop).toEqual({
      ok: false,
      error: 'After change 1, get off at a different station.',
    })
  })
})

describe('reverseCommute with changes', () => {
  it('runs the legs backwards, each the other way, keeping change times at their stations', () => {
    const back = reverseCommute(toBlandford)
    expect(
      legsOf(back).map((l) => [
        l.commute.stationName,
        l.commute.routeId,
        l.commute.directionId,
        l.commute.destinationName,
        l.changeMin,
      ]),
    ).toEqual([
      ['Blandford Street', 'Green-B', 1, 'Park Street', 0],
      ['Park Street', 'Red', 1, 'Kendall/MIT', 3],
    ])
    expect(back.walkMin).toBe(toBlandford.walkMin)
  })

  it('two changes: the change at State stays 4 min and at Downtown Crossing 2 min', () => {
    const back = legsOf(reverseCommute(twoChanges))
    expect(back.map((l) => [l.commute.stationName, l.commute.routeId, l.changeMin])).toEqual([
      ['South Station', 'Red', 0],
      ['Downtown Crossing', 'Orange', 2],
      ['State', 'Blue', 4],
    ])
  })

  it('reversing twice gives the commute back', () => {
    expect(reverseCommute(reverseCommute(toBlandford))).toEqual(toBlandford)
    expect(reverseCommute(reverseCommute(twoChanges))).toEqual(twoChanges)
  })
})

describe('parseArrivals', () => {
  const prediction = (
    trip: string,
    arrival: string | null,
    departure: string | null,
    rel?: string,
  ) => ({
    id: `p-${trip}-${arrival ?? departure}`,
    type: 'prediction',
    attributes: {
      arrival_time: arrival,
      departure_time: departure,
      schedule_relationship: rel ?? null,
    },
    relationships: { trip: { data: { id: trip, type: 'trip' } } },
  })

  it('takes each trip’s arrival, or its departure when no arrival is given, skipping cancelled', () => {
    const doc = {
      data: [
        prediction('r1', '2026-11-28T08:10:00-05:00', '2026-11-28T08:11:00-05:00'),
        prediction('r2', null, '2026-11-28T08:14:00-05:00'),
        prediction('r3', '2026-11-28T08:16:00-05:00', null), // ends its trip here: still arrives
        prediction('r4', '2026-11-28T08:18:00-05:00', null, 'CANCELLED'),
      ],
    } as unknown as PredictionsDocument
    expect(parseArrivals(doc)).toEqual(
      new Map([
        ['r1', NOW + 10 * MIN],
        ['r2', NOW + 14 * MIN],
        ['r3', NOW + 16 * MIN],
      ]),
    )
  })
})

describe('connections (DEC-065)', () => {
  const red = { ...train('red-1', 2), routeId: 'Red', line: 'Red' as const, branch: null }
  const arrivals = new Map([['red-1', NOW + 10 * MIN]])
  const greenB = [train('b1', 11), train('b2', 13), train('b3', 20)]

  it('picks the first train that leaves after arriving plus the change time', () => {
    // At Park Street 8:10, 3 min to change: ready 8:13, so the 8:13 train, 0 min spare.
    expect(connect(red, arrivals, greenB, 3)).toEqual({
      arrivesAt: NOW + 10 * MIN,
      next: greenB[1],
      spareMin: 0,
    })
    // 4 min to change: the 8:13 train is missed, the 8:20 one has 6 min spare.
    expect(connect(red, arrivals, greenB, 4)).toMatchObject({ next: greenB[2], spareMin: 6 })
  })

  it('no connection is guessed when the train has no live arrival at the change station', () => {
    expect(connect(red, new Map(), greenB, 3)).toEqual({
      arrivesAt: null,
      next: null,
      spareMin: null,
    })
    // A timetable train has a different trip id from live ones: never matched.
    const scheduled = { ...red, source: 'scheduled' as const }
    expect(connect(scheduled, arrivals, greenB, 3).arrivesAt).toBeNull()
  })

  it('says so when no train of the next leg leaves late enough', () => {
    expect(connect(red, arrivals, [train('b1', 11)], 3)).toEqual({
      arrivesAt: NOW + 10 * MIN,
      next: null,
      spareMin: null,
    })
  })

  it('chains: the connecting train’s own arrival picks the train after the second change', () => {
    const orange = [
      { ...train('o1', 9), routeId: 'Orange' },
      { ...train('o2', 12), routeId: 'Orange' },
    ]
    const redOut = [
      { ...train('r1', 15), routeId: 'Red' },
      { ...train('r2', 19), routeId: 'Red' },
    ]
    const blue = { ...train('blue-1', 1), routeId: 'Blue' }
    const chain = chainConnections(blue, [
      { departures: orange, arrivals: new Map([['blue-1', NOW + 6 * MIN]]), changeMin: 4 },
      { departures: redOut, arrivals: new Map([['o2', NOW + 14 * MIN]]), changeMin: 2 },
    ])
    expect(chain.map((c) => c.next?.tripId)).toEqual(['o2', 'r2'])
    // Without a first train, nothing is worked out; a broken link stops the chain.
    expect(
      chainConnections(null, [{ departures: orange, arrivals: new Map(), changeMin: 4 }]),
    ).toEqual([])
    const broken = chainConnections(blue, [
      { departures: orange, arrivals: new Map(), changeMin: 4 },
      { departures: redOut, arrivals: new Map(), changeMin: 2 },
    ])
    expect(broken).toEqual([{ arrivesAt: null, next: null, spareMin: null }])
  })
})

describe('alerts across legs (journeyRelevance)', () => {
  const legs = legsOf(toBlandford).map((l) => ({
    commute: l.commute,
    stretch:
      l.commute.routeId === 'Red'
        ? new Set(['place-knncl', 'place-chmnl', 'place-pktrm'])
        : new Set(['place-pktrm', 'place-boyls', 'place-kencl', 'place-bland']),
  }))
  const alert = (routeId: string, stationId: string | null, ride = true): LineAlert => ({
    id: 'a',
    header: 'h',
    description: null,
    effect: 'SUSPENSION',
    severity: 7,
    level: 'major',
    lines: [],
    timing: 'active',
    start: null,
    end: null,
    entities: [{ routeId, stationId, directionId: null, ride }],
    updatedAt: null,
  })

  it('an alert on the stretch ridden after the change affects the trip', () => {
    expect(journeyRelevance(alert('Green-B', 'place-kencl'), legs)).toBe('direct')
  })
  it('an alert on the first line beyond the change is elsewhere on the route', () => {
    expect(journeyRelevance(alert('Red', 'place-jfk'), legs)).toBe('indirect')
  })
  it('a closure of the change station affects the trip on both legs', () => {
    expect(journeyRelevance(alert('Red', 'place-pktrm', false), legs)).toBe('direct')
    expect(journeyRelevance(alert('Green-B', 'place-pktrm', false), legs)).toBe('direct')
  })
  it('another line entirely: none', () => {
    expect(journeyRelevance(alert('Orange', null), legs)).toBe('none')
  })
})
