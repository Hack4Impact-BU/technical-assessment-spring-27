import { useEffect, useState } from 'react'
import {
  fetchMbtaCollection,
  type MbtaCollection,
} from '../services/mbta'

type PredictionAttributes = {
  arrival_time: string | null
  departure_time: string | null
  direction_id: number
  status: string | null
}

type RouteAttributes = {
  direction_destinations?: unknown
  direction_names?: unknown
  long_name?: unknown
  short_name?: unknown
}

type Arrival = {
  id: string
  timestamp: number
  status: string | null
}

export type ArrivalGroup = {
  key: string
  destination: string
  routeName: string
  terminalAtStop: boolean
  arrivals: Arrival[]
}

export type StopPredictionsState =
  | { status: 'loading' }
  | { status: 'error'; error: string }
  | {
      status: 'success'
      groups: ArrivalGroup[]
      refreshError?: string
    }

const REFRESH_INTERVAL_MS = 30_000

export function useStopPredictions(
  stopId: string,
  stopName: string,
  routeIds: readonly string[],
): StopPredictionsState {
  const routeFilter = routeIds.join(',')
  const requestKey = `${stopId}:${stopName}:${routeFilter}`
  const [result, setResult] = useState<{
    key: string
    state: StopPredictionsState
  } | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    let refreshTimeout: ReturnType<typeof setTimeout>

    async function loadPredictions() {
      setResult((current) =>
        current?.key === requestKey && current.state.status === 'success'
          ? current
          : { key: requestKey, state: { status: 'loading' } },
      )

      try {
        const filters: Record<string, string> = {
          'filter[stop]': stopId,
          include: 'route,trip',
          sort: 'arrival_time',
          'page[limit]': '100',
        }
        if (routeFilter) {
          filters['filter[route]'] = routeFilter
        }

        const collection = await fetchMbtaCollection<PredictionAttributes>(
          'predictions',
          filters,
          controller.signal,
        )

        if (!active) {
          return
        }

        setResult({
          key: requestKey,
          state: {
            status: 'success',
            groups: groupPredictions(collection, stopName),
          },
        })
      } catch (error) {
        if (!active || controller.signal.aborted) {
          return
        }

        const message =
          error instanceof Error
            ? error.message
            : 'Unable to load arrival predictions.'
        setResult((current) =>
          current?.key === requestKey && current.state.status === 'success'
            ? { ...current, state: { ...current.state, refreshError: message } }
            : { key: requestKey, state: { status: 'error', error: message } },
        )
      } finally {
        if (active) {
          refreshTimeout = setTimeout(loadPredictions, REFRESH_INTERVAL_MS)
        }
      }
    }

    void loadPredictions()

    return () => {
      active = false
      controller.abort()
      clearTimeout(refreshTimeout)
    }
  }, [requestKey, routeFilter, stopId, stopName])

  return result?.key === requestKey
    ? result.state
    : { status: 'loading' }
}

function groupPredictions(
  collection: MbtaCollection<PredictionAttributes>,
  stopName: string,
): ArrivalGroup[] {
  const includedResources = new Map(
    (collection.included ?? []).map((resource) => [
      `${resource.type}:${resource.id}`,
      resource.attributes,
    ]),
  )
  const groups = new Map<string, ArrivalGroup>()
  const now = Date.now()

  for (const prediction of collection.data) {
    const { arrival_time, departure_time, direction_id, status } =
      prediction.attributes
    if (direction_id !== 0 && direction_id !== 1) {
      continue
    }

    const timestamp = Date.parse(arrival_time ?? departure_time ?? '')
    if (!Number.isFinite(timestamp) || timestamp < now) {
      continue
    }

    const routeId = prediction.relationships?.route?.data?.id ?? 'route'
    const tripId = prediction.relationships?.trip?.data?.id
    const route = getRouteAttributes(includedResources.get(`route:${routeId}`))
    const tripHeadSign = tripId
      ? getTripHeadSign(includedResources.get(`trip:${tripId}`))
      : null
    const direction = direction_id
    const destination =
      tripHeadSign ??
      getDirectionValue(route?.direction_destinations, direction) ??
      getDirectionValue(route?.direction_names, direction) ??
      `Direction ${direction + 1}`
    const routeName =
      getNonEmptyString(route?.short_name) ??
      getNonEmptyString(route?.long_name) ??
      routeId
    const terminalAtStop =
      normalizeStopName(destination) === normalizeStopName(stopName)
    const key = `${routeId}:${direction}:${normalizeStopName(destination)}`
    const group = groups.get(key) ?? {
      key,
      destination,
      routeName,
      terminalAtStop,
      arrivals: [],
    }

    group.arrivals.push({
      id: prediction.id,
      timestamp,
      status,
    })
    groups.set(key, group)
  }

  return [...groups.values()]
    .map((group) => ({
      ...group,
      arrivals: group.arrivals
        .sort((left, right) => left.timestamp - right.timestamp)
        .slice(0, 3),
    }))
    .sort(
      (left, right) =>
        left.arrivals[0].timestamp - right.arrivals[0].timestamp,
    )
}

function getRouteAttributes(value: unknown): RouteAttributes | null {
  if (typeof value !== 'object' || value === null) {
    return null
  }

  return {
    direction_destinations:
      'direction_destinations' in value
        ? value.direction_destinations
        : undefined,
    direction_names: 'direction_names' in value ? value.direction_names : undefined,
    long_name: 'long_name' in value ? value.long_name : undefined,
    short_name: 'short_name' in value ? value.short_name : undefined,
  }
}

function getDirectionValue(value: unknown, direction: number): string | null {
  if (
    Array.isArray(value) &&
    typeof value[direction] === 'string' &&
    value[direction].trim().length > 0
  ) {
    return value[direction]
  }

  return null
}

function getTripHeadSign(value: unknown): string | null {
  if (
    typeof value === 'object' &&
    value !== null &&
    'headsign' in value
  ) {
    return getNonEmptyString(value.headsign)
  }

  return null
}

function normalizeStopName(name: string): string {
  return name.trim().replace(/[^a-z0-9]/gi, '').toLowerCase()
}

function getNonEmptyString(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value : null
}
