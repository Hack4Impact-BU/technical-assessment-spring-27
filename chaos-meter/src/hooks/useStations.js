import { useEffect, useState } from 'react'

const API_KEY = import.meta.env.VITE_MBTA_API_KEY
const ROUTES = 'Red,Orange,Blue,Green-B,Green-C,Green-D,Green-E,Mattapan'
// Filtering stops by route returns parent stations ("place-pktrm" = Park Street),
// which cover every platform at that station.
const STATIONS_URL = `https://api-v3.mbta.com/stops?filter[route]=${ROUTES}&api_key=${API_KEY}`

// The station list doesn't change, so this fetches once.
export function useStations() {
  const [stations, setStations] = useState([])
  const [error, setError] = useState(null)

  useEffect(() => {
    let cancelled = false

    async function loadStations() {
      try {
        const res = await fetch(STATIONS_URL)
        if (!res.ok) throw new Error(`MBTA API error: ${res.status}`)
        const json = await res.json()
        const sorted = json.data
          .map((stop) => ({ id: stop.id, name: stop.attributes.name }))
          .sort((a, b) => a.name.localeCompare(b.name))
        if (!cancelled) setStations(sorted)
      } catch (err) {
        if (!cancelled) setError(err.message)
      }
    }

    loadStations()
    return () => {
      cancelled = true
    }
  }, [])

  return { stations, error }
}
