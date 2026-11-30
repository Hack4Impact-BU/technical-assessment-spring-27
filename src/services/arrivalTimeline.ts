export type ArrivalTimelineGroup = {
  destination: string
  routeName: string
  terminalAtStop: boolean
  arrivals: { timestamp: number }[]
}

export type ArrivalTimelineDataPoint = {
  interval: string
  count: number
}

export type ArrivalDirectionSummary = {
  label: string
  count: number
}

const WINDOW_MINUTES = 60
const BUCKET_MINUTES = 10
const BUCKET_COUNT = WINDOW_MINUTES / BUCKET_MINUTES
const MINUTE_MS = 60_000

export function buildTimelineData(
  groups: readonly ArrivalTimelineGroup[],
  now: number,
): ArrivalTimelineDataPoint[] {
  const windowEnd = now + WINDOW_MINUTES * MINUTE_MS
  const counts = Array.from({ length: BUCKET_COUNT }, () => 0)

  for (const group of groups) {
    if (group.terminalAtStop) {
      continue
    }

    for (const arrival of group.arrivals) {
      if (arrival.timestamp < now || arrival.timestamp >= windowEnd) {
        continue
      }

      const bucketIndex = Math.floor(
        (arrival.timestamp - now) / (BUCKET_MINUTES * MINUTE_MS),
      )
      counts[bucketIndex] += 1
    }
  }

  return counts.map((count, index) => ({
    interval: `${index * BUCKET_MINUTES}-${(index + 1) * BUCKET_MINUTES} min`,
    count,
  }))
}

export function getDirectionSummaries(
  groups: readonly ArrivalTimelineGroup[],
  now: number,
): ArrivalDirectionSummary[] {
  const windowEnd = now + WINDOW_MINUTES * MINUTE_MS

  return groups
    .filter((group) => !group.terminalAtStop)
    .map((group) => ({
      label: `${group.routeName} · Toward ${group.destination}`,
      count: group.arrivals.filter(
        (arrival) =>
          arrival.timestamp >= now && arrival.timestamp < windowEnd,
      ).length,
    }))
    .filter((group) => group.count > 0)
}
