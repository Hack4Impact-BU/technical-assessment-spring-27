import { useEffect, useState } from 'react'
import CommuteCard from '../components/CommuteCard'
import { useStations } from '../hooks/useStations'

const STORAGE_KEY = 'commute-stations'
const MAX_MATCHES = 8

function loadSavedStations() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY))
    return Array.isArray(saved) ? saved : []
  } catch {
    return []
  }
}

function CommuteView({ autoRefresh }) {
  const { stations, error } = useStations()
  const [savedIds, setSavedIds] = useState(loadSavedStations)
  const [search, setSearch] = useState('')
  const [now, setNow] = useState(() => Date.now())

  // Save the list whenever it changes, so it survives page reloads.
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(savedIds))
  }, [savedIds])

  // Tick the clock every 5 seconds so the countdowns keep moving between fetches.
  useEffect(() => {
    const intervalId = setInterval(() => setNow(Date.now()), 5000)
    return () => clearInterval(intervalId)
  }, [])

  function addStation(id) {
    setSavedIds((current) => (current.includes(id) ? current : [...current, id]))
    setSearch('')
  }

  function removeStation(id) {
    setSavedIds((current) => current.filter((savedId) => savedId !== id))
  }

  const stationNames = Object.fromEntries(stations.map((s) => [s.id, s.name]))
  const query = search.trim().toLowerCase()
  const matches =
    query === ''
      ? []
      : stations
          .filter((s) => s.name.toLowerCase().includes(query) && !savedIds.includes(s.id))
          .slice(0, MAX_MATCHES)

  return (
    <section className="view">
      <h2>My Commute</h2>
      <p className="commute-muted">
        Save the stations you use and see live arrival countdowns. Your list is saved in this
        browser.
      </p>

      <div className="station-picker">
        <input
          type="search"
          className="search"
          placeholder="Add a station (e.g. Park Street)"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {error && <p className="error">Couldn't load stations: {error}</p>}
        {matches.length > 0 && (
          <div className="station-matches">
            {matches.map((s) => (
              <button key={s.id} onClick={() => addStation(s.id)}>
                + {s.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {savedIds.length === 0 ? (
        <p className="empty-state">Search for a station above to start your commute board 🚉</p>
      ) : (
        <div className="commute-grid">
          {savedIds.map((id) => (
            <CommuteCard
              key={id}
              stationId={id}
              stationName={stationNames[id] ?? id}
              autoRefresh={autoRefresh}
              now={now}
              onRemove={() => removeStation(id)}
            />
          ))}
        </div>
      )}
    </section>
  )
}

export default CommuteView
