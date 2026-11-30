import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildTimelineData,
  getDirectionSummaries,
  type ArrivalTimelineGroup,
} from '../src/services/arrivalTimeline.ts'

test('bins rideable arrivals into half-open 10-minute windows', () => {
  const now = 1_800_000_000_000
  const groups: ArrivalTimelineGroup[] = [
    {
      destination: 'North',
      routeName: 'Green-B',
      terminalAtStop: false,
      arrivals: [
        { timestamp: now - 1 },
        { timestamp: now },
        { timestamp: now + 599_999 },
        { timestamp: now + 600_000 },
        { timestamp: now + 3_599_999 },
        { timestamp: now + 3_600_000 },
      ],
    },
    {
      destination: 'Terminal',
      routeName: 'Green-B',
      terminalAtStop: true,
      arrivals: [{ timestamp: now + 60_000 }],
    },
  ]

  const timeline = buildTimelineData(groups, now)
  const summaries = getDirectionSummaries(groups, now)

  assert.deepEqual(
    timeline.map(({ count }) => count),
    [2, 1, 0, 0, 0, 1],
  )
  assert.deepEqual(summaries, [
    { label: 'Green-B · Toward North', count: 4 },
  ])
  assert.equal(
    timeline.reduce((total, point) => total + point.count, 0),
    summaries.reduce((total, summary) => total + summary.count, 0),
  )
})
