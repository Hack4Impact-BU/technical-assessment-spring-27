import { useEffect, useState } from 'react'
import { decodePolyline } from '../polyline'

const API_KEY = import.meta.env.VITE_MBTA_API_KEY
const ROUTES = 'Red,Orange,Blue,Green-B,Green-C,Green-D,Green-E,Mattapan'
const SHAPES_URL =
  `https://api-v3.mbta.com/route_patterns?filter[route]=${ROUTES}` +
  `&filter[canonical]=true&include=representative_trip.shape&api_key=${API_KEY}`

// Route lines don't change during the day, so this fetches once (no interval).
export function useRouteShapes() {
  const [shapes, setShapes] = useState([])

  useEffect(() => {
    let cancelled = false

    async function loadShapes() {
      try {
        const res = await fetch(SHAPES_URL)
        if (!res.ok) throw new Error(`MBTA API error: ${res.status}`)
        const json = await res.json()

        const includedById = {}
        for (const item of json.included ?? []) {
          includedById[`${item.type}/${item.id}`] = item
        }

        // Each route has one canonical pattern per direction; both directions
        // follow the same track, so drawing direction 0 is enough.
        const result = []
        for (const pattern of json.data) {
          if (pattern.attributes.direction_id !== 0) continue
          const tripId = pattern.relationships.representative_trip.data?.id
          const trip = includedById[`trip/${tripId}`]
          const shapeId = trip?.relationships.shape.data?.id
          const shape = includedById[`shape/${shapeId}`]
          if (!shape) continue

          result.push({
            id: pattern.id,
            routeId: pattern.relationships.route.data.id,
            positions: decodePolyline(shape.attributes.polyline),
          })
        }

        if (!cancelled) setShapes(result)
      } catch (err) {
        // The map still works without route lines, so just log the problem.
        console.error('Could not load route shapes:', err)
      }
    }

    loadShapes()
    return () => {
      cancelled = true
    }
  }, [])

  return shapes
}
