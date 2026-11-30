import { useCallback, useEffect, useState } from 'react'

const API_KEY = import.meta.env.VITE_MBTA_API_KEY
const REFRESH_MS = 30000

// Upcoming subway departures for one station, refreshed every 30 seconds.
export function usePredictions(stationId, autoRefresh) {
  const [predictions, setPredictions] = useState([])
  const [error, setError] = useState(null)
  const [loaded, setLoaded] = useState(false)

  const loadPredictions = useCallback(async () => {
    try {
      const url =
        `https://api-v3.mbta.com/predictions?filter[stop]=${stationId}` +
        `&filter[route_type]=0,1&include=route,trip&api_key=${API_KEY}`
      const res = await fetch(url)
      if (!res.ok) throw new Error(`MBTA API error: ${res.status}`)
      const json = await res.json()

      const routesById = {}
      const tripsById = {}
      for (const item of json.included ?? []) {
        if (item.type === 'route') routesById[item.id] = item
        if (item.type === 'trip') tripsById[item.id] = item
      }

      const list = []
      for (const p of json.data) {
        const { arrival_time, departure_time, direction_id, status, schedule_relationship } =
          p.attributes
        if (schedule_relationship === 'CANCELLED' || schedule_relationship === 'SKIPPED') continue

        // The last stop of a line has no departure time, so fall back to arrival.
        const time = departure_time ?? arrival_time
        if (!time) continue

        const routeId = p.relationships.route.data?.id ?? ''
        const route = routesById[routeId]
        const trip = tripsById[p.relationships.trip.data?.id]

        list.push({
          id: p.id,
          routeId,
          lineName: route?.attributes.long_name ?? routeId,
          headsign:
            trip?.attributes.headsign ??
            route?.attributes.direction_destinations?.[direction_id] ??
            '',
          time: new Date(time).getTime(),
          status,
        })
      }

      list.sort((a, b) => a.time - b.time)
      setPredictions(list)
      setError(null)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoaded(true)
    }
  }, [stationId])

  useEffect(() => {
    loadPredictions()
    if (!autoRefresh) return
    const intervalId = setInterval(loadPredictions, REFRESH_MS)
    return () => clearInterval(intervalId)
  }, [autoRefresh, loadPredictions])

  return { predictions, error, loaded }
}
