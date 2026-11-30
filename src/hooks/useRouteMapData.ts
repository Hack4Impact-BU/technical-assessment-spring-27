import { useEffect, useState } from 'react'
import { decode } from '@mapbox/polyline'
import { fetchAllMbtaRecords } from '../services/mbta'

type MbtaShapeAttributes = {
  polyline: string | null
}

type MbtaStopAttributes = {
  latitude: number | null
  longitude: number | null
  municipality: string | null
  name: string
}

export type RouteShape = {
  id: string
  positions: [number, number][]
}

export type MapStop = {
  id: string
  latitude: number
  longitude: number
  municipality: string | null
  name: string
}

type RouteMapData =
  | { status: 'loading'; shapes: RouteShape[]; stops: MapStop[] }
  | { status: 'success'; shapes: RouteShape[]; stops: MapStop[] }
  | {
      status: 'error'
      error: string
      shapes: RouteShape[]
      stops: MapStop[]
    }

const EMPTY_DATA: RouteMapData = {
  status: 'success',
  shapes: [],
  stops: [],
}
const LOADING_DATA: RouteMapData = {
  status: 'loading',
  shapes: [],
  stops: [],
}

export function useRouteMapData(routeIds: readonly string[]): RouteMapData {
  const routeFilter = routeIds.join(',')
  const [result, setResult] = useState<{
    data: RouteMapData
    routeFilter: string
  } | null>(null)

  useEffect(() => {
    if (!routeFilter) {
      return
    }

    const controller = new AbortController()
    const routeIdsForRequest = routeFilter.split(',')

    Promise.all(
      routeIdsForRequest.map(async (routeId) => {
        const filters = { 'filter[route]': routeId }
        const [shapeRecords, stopRecords] = await Promise.all([
          fetchAllMbtaRecords<MbtaShapeAttributes>(
            'shapes',
            filters,
            controller.signal,
          ),
          fetchAllMbtaRecords<MbtaStopAttributes>(
            'stops',
            filters,
            controller.signal,
          ),
        ])

        return { routeId, shapeRecords, stopRecords }
      }),
    )
      .then((routeResults) => {
        const stopRecords = routeResults.flatMap((result) => result.stopRecords)
        const shapes = routeResults.flatMap(({ routeId, shapeRecords }) =>
          shapeRecords.flatMap(({ id, attributes }) => {
            if (!attributes.polyline) {
              return []
            }

            const positions = decode(attributes.polyline)
            return positions.length > 1
              ? [{ id: `${routeId}:${id}`, positions }]
              : []
          }),
        )

        const stopsById = new Map<string, MapStop>()
        for (const { id, attributes } of stopRecords) {
          const { latitude, longitude, municipality, name } = attributes
          if (
            typeof latitude === 'number' &&
            Number.isFinite(latitude) &&
            typeof longitude === 'number' &&
            Number.isFinite(longitude)
          ) {
            stopsById.set(id, { id, latitude, longitude, municipality, name })
          }
        }

        setResult({
          routeFilter,
          data: { status: 'success', shapes, stops: [...stopsById.values()] },
        })
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) {
          return
        }

        setResult({
          routeFilter,
          data: {
            status: 'error',
            error:
              error instanceof Error
                ? error.message
                : 'Unable to load MBTA route data.',
            shapes: [],
            stops: [],
          },
        })
      })

    return () => controller.abort()
  }, [routeFilter])

  if (!routeFilter) {
    return EMPTY_DATA
  }

  return result?.routeFilter === routeFilter ? result.data : LOADING_DATA
}
