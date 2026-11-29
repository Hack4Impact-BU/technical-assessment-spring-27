import { useEffect, useState } from 'react'
import {
  fetchAllMbtaCollection,
  type MbtaCollection,
  type MbtaRecord,
} from '../services/mbta'

type VehicleAttributes = {
  bearing: number | null
  current_status: string | null
  current_stop_sequence: number | null
  direction_id: number | null
  label: string | null
  latitude: number | null
  longitude: number | null
}

type LocatedVehicleRecord = Omit<
  MbtaRecord<VehicleAttributes>,
  'attributes'
> & {
  attributes: VehicleAttributes & {
    latitude: number
    longitude: number
  }
}

type PredictionAttributes = {
  stop_sequence: number | null
}

type RouteAttributes = {
  direction_destinations?: unknown
  direction_names?: unknown
  long_name?: unknown
  short_name?: unknown
}

type PredictedStop = {
  sequence: number
  name: string
}

export type LiveVehicle = {
  id: string
  latitude: number
  longitude: number
  label: string | null
  routeName: string
  direction: string
  status: string
  nextStop: string
  bearing: number | null
}

export type VehiclesState =
  | { status: 'loading' }
  | { status: 'error'; error: string }
  | {
      status: 'success'
      vehicles: LiveVehicle[]
      nextStopError?: string
      refreshError?: string
    }

const REFRESH_INTERVAL_MS = 15_000
const MAX_TRIP_FILTER_LENGTH = 180

export function useVehicles(routeIds: readonly string[]): VehiclesState {
  const routeFilter = routeIds.join(',')
  const [result, setResult] = useState<{
    routeFilter: string
    state: VehiclesState
  } | null>(null)

  useEffect(() => {
    if (!routeFilter) {
      return
    }

    let active = true
    let refreshTimeout: ReturnType<typeof setTimeout> | undefined
    let requestController: AbortController | null = null

    async function refreshVehicles() {
      const controller = new AbortController()
      requestController = controller

      try {
        const collection = await fetchAllMbtaCollection<VehicleAttributes>(
          'vehicles',
          {
            'filter[route]': routeFilter,
            include: 'route,stop,trip',
          },
          controller.signal,
        )
        const locatedVehicles = collection.data.filter(hasValidCoordinates)
        const stoppedVehicles = locatedVehicles.filter(
          ({ attributes, relationships }) =>
            attributes.current_status === 'STOPPED_AT' &&
            typeof attributes.current_stop_sequence === 'number' &&
            relationships?.trip?.data !== null &&
            relationships?.trip?.data !== undefined,
        )

        let nextStopsByTrip = new Map<string, PredictedStop[]>()
        let nextStopError: string | undefined
        try {
          nextStopsByTrip = await fetchNextStops(
            stoppedVehicles,
            controller.signal,
          )
        } catch (error) {
          if (controller.signal.aborted) {
            throw error
          }
          nextStopError =
            error instanceof Error
              ? error.message
              : 'Unable to load next-stop predictions.'
        }

        if (!active) {
          return
        }

        setResult({
          routeFilter,
          state: {
            status: 'success',
            vehicles: mapVehicles(collection, nextStopsByTrip),
            ...(nextStopError ? { nextStopError } : {}),
          },
        })
      } catch (error) {
        if (!active || controller.signal.aborted) {
          return
        }

        const message =
          error instanceof Error
            ? error.message
            : 'Unable to load live MBTA vehicles.'
        setResult((current) =>
          current?.routeFilter === routeFilter &&
          current.state.status === 'success'
            ? {
                ...current,
                state: { ...current.state, refreshError: message },
              }
            : { routeFilter, state: { status: 'error', error: message } },
        )
      } finally {
        if (active) {
          refreshTimeout = setTimeout(
            refreshVehicles,
            REFRESH_INTERVAL_MS,
          )
        }
      }
    }

    void refreshVehicles()

    return () => {
      active = false
      requestController?.abort()
      clearTimeout(refreshTimeout)
    }
  }, [routeFilter])

  if (!routeFilter) {
    return { status: 'success', vehicles: [] }
  }

  return result?.routeFilter === routeFilter
    ? result.state
    : { status: 'loading' }
}

async function fetchNextStops(
  vehicles: readonly MbtaRecord<VehicleAttributes>[],
  signal: AbortSignal,
): Promise<Map<string, PredictedStop[]>> {
  const tripIds = [
    ...new Set(
      vehicles.flatMap(({ relationships }) => {
        const tripId = relationships?.trip?.data?.id
        return tripId ? [tripId] : []
      }),
    ),
  ]
  if (tripIds.length === 0) {
    return new Map()
  }

  const tripChunks = chunkValues(tripIds, MAX_TRIP_FILTER_LENGTH)
  const collections = await Promise.all(
    tripChunks.map((tripChunk) =>
      fetchAllMbtaCollection<PredictionAttributes>(
        'predictions',
        {
          'filter[trip]': tripChunk.join(','),
          include: 'stop',
          sort: 'stop_sequence',
        },
        signal,
      ),
    ),
  )

  const stopNames = new Map<string, string>()
  const predictionsByTrip = new Map<string, PredictedStop[]>()

  for (const collection of collections) {
    for (const resource of collection.included ?? []) {
      if (resource.type === 'stop') {
        const name = getStopName(resource.attributes)
        if (name) {
          stopNames.set(resource.id, name)
        }
      }
    }

    for (const prediction of collection.data) {
      const tripId = prediction.relationships?.trip?.data?.id
      const stopId = prediction.relationships?.stop?.data?.id
      const sequence = prediction.attributes.stop_sequence
      const name = stopId ? stopNames.get(stopId) : undefined
      if (!tripId || !stopId || typeof sequence !== 'number' || !name) {
        continue
      }

      const tripPredictions = predictionsByTrip.get(tripId) ?? []
      tripPredictions.push({ sequence, name })
      predictionsByTrip.set(tripId, tripPredictions)
    }
  }

  for (const predictions of predictionsByTrip.values()) {
    predictions.sort((left, right) => left.sequence - right.sequence)
  }

  return predictionsByTrip
}

function mapVehicles(
  collection: MbtaCollection<VehicleAttributes>,
  nextStopsByTrip: ReadonlyMap<string, PredictedStop[]>,
): LiveVehicle[] {
  const included = new Map(
    (collection.included ?? []).map((resource) => [
      `${resource.type}:${resource.id}`,
      resource.attributes,
    ]),
  )

  return collection.data.flatMap((vehicle) => {
    if (!hasValidCoordinates(vehicle)) {
      return []
    }

    const { attributes, relationships } = vehicle
    const routeId = relationships?.route?.data?.id ?? 'Unknown route'
    const tripId = relationships?.trip?.data?.id
    const stopId = relationships?.stop?.data?.id
    const route = getRouteAttributes(included.get(`route:${routeId}`))
    const tripHeadSign = tripId
      ? getTripHeadSign(included.get(`trip:${tripId}`))
      : null
    const currentStopName = stopId
      ? getStopName(included.get(`stop:${stopId}`))
      : null
    const directionName =
      typeof attributes.direction_id === 'number'
        ? getDirectionValue(route?.direction_names, attributes.direction_id)
        : null
    const destination =
      tripHeadSign ??
      (typeof attributes.direction_id === 'number'
        ? getDirectionValue(
            route?.direction_destinations,
            attributes.direction_id,
          )
        : null)
    const nextStop =
      attributes.current_status === 'STOPPED_AT'
        ? getNextPredictedStop(
            tripId,
            attributes.current_stop_sequence,
            nextStopsByTrip,
          ) ??
          (currentStopName &&
          tripHeadSign &&
          normalizeStopName(currentStopName) === normalizeStopName(tripHeadSign)
            ? 'Terminal stop — no further stop'
            : 'Not reported')
        : currentStopName ?? 'Not reported'

    return [
      {
        id: vehicle.id,
        latitude: attributes.latitude,
        longitude: attributes.longitude,
        label: attributes.label,
        routeName:
          getNonEmptyString(route?.short_name) ??
          getNonEmptyString(route?.long_name) ??
          routeId,
        direction: destination
          ? `${directionName ?? formatDirectionId(attributes.direction_id)} · toward ${destination}`
          : directionName ?? formatDirectionId(attributes.direction_id),
        status: formatVehicleStatus(attributes.current_status),
        nextStop,
        bearing: attributes.bearing,
      },
    ]
  })
}

function getNextPredictedStop(
  tripId: string | undefined,
  currentSequence: number | null,
  nextStopsByTrip: ReadonlyMap<string, PredictedStop[]>,
): string | null {
  if (!tripId || typeof currentSequence !== 'number') {
    return null
  }

  return (
    nextStopsByTrip
      .get(tripId)
      ?.find(({ sequence }) => sequence > currentSequence)?.name ?? null
  )
}

function hasValidCoordinates(
  vehicle: MbtaRecord<VehicleAttributes>,
): vehicle is LocatedVehicleRecord {
  const { latitude, longitude } = vehicle.attributes
  return (
    typeof latitude === 'number' &&
    Number.isFinite(latitude) &&
    typeof longitude === 'number' &&
    Number.isFinite(longitude)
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
    direction_names:
      'direction_names' in value ? value.direction_names : undefined,
    long_name: 'long_name' in value ? value.long_name : undefined,
    short_name: 'short_name' in value ? value.short_name : undefined,
  }
}

function getStopName(value: unknown): string | null {
  if (typeof value === 'object' && value !== null && 'name' in value) {
    return getNonEmptyString(value.name)
  }

  return null
}

function getTripHeadSign(value: unknown): string | null {
  if (typeof value === 'object' && value !== null && 'headsign' in value) {
    return getNonEmptyString(value.headsign)
  }

  return null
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

function getNonEmptyString(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value : null
}

function formatDirectionId(directionId: number | null): string {
  return typeof directionId === 'number'
    ? `Direction ${directionId + 1}`
    : 'Direction unavailable'
}

function formatVehicleStatus(status: string | null): string {
  return status
    ? status
        .split('_')
        .map((word) => word.charAt(0) + word.slice(1).toLowerCase())
        .join(' ')
    : 'Not reported'
}

function normalizeStopName(name: string): string {
  return name.trim().replace(/[^a-z0-9]/gi, '').toLowerCase()
}

function chunkValues(values: readonly string[], maxLength: number): string[][] {
  const chunks: string[][] = []
  let chunk: string[] = []

  for (const value of values) {
    const nextLength = chunk.length
      ? chunk.join(',').length + value.length + 1
      : value.length

    if (chunk.length > 0 && nextLength > maxLength) {
      chunks.push(chunk)
      chunk = []
    }
    chunk.push(value)
  }

  if (chunk.length > 0) {
    chunks.push(chunk)
  }

  return chunks
}
