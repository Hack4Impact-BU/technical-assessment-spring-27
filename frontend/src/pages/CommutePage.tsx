// CommutePage.tsx — "My Commute": bookmark stations and watch live arrival countdowns.
// Saved stations live in localStorage (see useSavedStations), so they survive page reloads.

import { useCallback, useMemo, useState } from 'react'
import { fetchPredictions, fetchStations } from '../api/mbta'
import type { Prediction, Station } from '../api/types'
import { CloseIcon, PlusIcon, SearchIcon } from '../components/Icons'
import { LinePill } from '../components/LinePill'
import { useTransit } from '../context/transit'
import { useNow } from '../hooks/useNow'
import { usePolledResource } from '../hooks/usePolledResource'
import { MAX_SAVED, useSavedStations } from '../hooks/useSavedStations'
import { countdown } from '../lib/format'

const PREDICTIONS_INTERVAL_MS = 30_000
const ARRIVALS_PER_STATION = 6

// Handy one-tap suggestions for BU students (shown until you save something).
const QUICK_PICKS = ['place-bucen', 'place-buest', 'place-kencl', 'place-pktrm', 'place-sstat']

// The station list (~275 stations) never changes, so we fetch it at most once per visit to the site.
// We deliberately DON'T pass an abort signal: this shared request must not be cancelled
// just because one component that asked for it unmounted.
let stationsPromise: Promise<Station[]> | null = null
function loadStationsOnce(): Promise<Station[]> {
  if (!stationsPromise) {
    stationsPromise = fetchStations().catch((err) => {
      stationsPromise = null // allow a retry
      throw err
    })
  }
  return stationsPromise
}

export function CommutePage() {
  const { routes, live, refreshToken } = useTransit()
  const { savedIds, add, remove } = useSavedStations()
  const [query, setQuery] = useState('')
  const now = useNow(1000) // re-render every second so countdowns tick

  const stationsFeed = usePolledResource(loadStationsOnce)
  const stations = useMemo(() => stationsFeed.data ?? [], [stationsFeed.data])
  const stationById = useMemo(() => new Map(stations.map((s) => [s.id, s])), [stations])

  // useCallback keeps the same function between renders unless the saved list changes,
  // so usePolledResource doesn't refetch on every render.
  const savedKey = savedIds.join(',')
  const loadPredictions = useCallback(
    (signal: AbortSignal) => fetchPredictions(savedKey ? savedKey.split(',') : [], signal),
    [savedKey],
  )
  const predictionsFeed = usePolledResource(loadPredictions, {
    intervalMs: live ? PREDICTIONS_INTERVAL_MS : null,
    refreshToken,
    enabled: savedIds.length > 0,
  })

  // Group predictions by station → { "place-pktrm": [next arrivals…], … }
  const arrivalsByStation = useMemo(() => {
    const grouped = new Map<string, Prediction[]>()
    for (const p of predictionsFeed.data ?? []) {
      const list = grouped.get(p.stationId) ?? []
      list.push(p)
      grouped.set(p.stationId, list)
    }
    return grouped
  }, [predictionsFeed.data])

  const q = query.trim().toLowerCase()
  const searchResults = q
    ? stations.filter((s) => s.name.toLowerCase().includes(q) && !savedIds.includes(s.id)).slice(0, 8)
    : []
  const quickPicks = QUICK_PICKS.map((id) => stationById.get(id)).filter((s): s is Station => !!s && !savedIds.includes(s.id))
  const full = savedIds.length >= MAX_SAVED

  return (
    <div className="commute-page">
      <section className="card commute-search">
        <h2 className="section-title">My Commute</h2>
        <p className="section-sub">
          Save up to {MAX_SAVED} stations and get live arrival countdowns. Saved on this device, no account needed.
        </p>

        <label className="search search-large">
          <SearchIcon />
          <input
            type="search"
            placeholder={stationsFeed.loading ? 'Loading stations…' : 'Find a station (e.g. Kenmore, Park Street)…'}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            disabled={full}
            aria-label="Search stations"
          />
        </label>
        {full && <p className="muted small">You've saved the maximum of {MAX_SAVED}. Remove one to add another.</p>}

        {searchResults.length > 0 && (
          <ul className="station-results">
            {searchResults.map((s) => (
              <li key={s.id}>
                <button
                  className="station-result"
                  onClick={() => {
                    add(s.id)
                    setQuery('')
                  }}
                >
                  <span>
                    <strong>{s.name}</strong> <span className="muted">{s.municipality}</span>
                  </span>
                  <PlusIcon />
                </button>
              </li>
            ))}
          </ul>
        )}
        {q && searchResults.length === 0 && !stationsFeed.loading && <p className="muted small">No stations match "{query}".</p>}

        {savedIds.length === 0 && quickPicks.length > 0 && (
          <div className="quick-picks">
            <span className="muted small">Quick add:</span>
            {quickPicks.map((s) => (
              <button key={s.id} className="chip chip-plain" onClick={() => add(s.id)}>
                <PlusIcon /> {s.name}
              </button>
            ))}
          </div>
        )}
      </section>

      {savedIds.length === 0 ? (
        <p className="empty card">No saved stations yet. Search above or tap a quick pick to start your commute board.</p>
      ) : (
        <section className="commute-grid">
          {savedIds.map((id) => {
            const station = stationById.get(id)
            // Hide arrivals more than 30s in the past (the train already left).
            const arrivals = (arrivalsByStation.get(id) ?? [])
              .filter((p) => new Date(p.time).getTime() > now.getTime() - 30_000)
              .slice(0, ARRIVALS_PER_STATION)

            return (
              <article key={id} className="card commute-card">
                <header className="commute-card-header">
                  <div>
                    <h3>{station?.name ?? id}</h3>
                    {station && <span className="muted small">{station.municipality}</span>}
                  </div>
                  <button className="icon-button small" onClick={() => remove(id)} aria-label={`Remove ${station?.name ?? id}`}>
                    <CloseIcon />
                  </button>
                </header>

                {predictionsFeed.loading && !predictionsFeed.data ? (
                  <p className="muted small">Checking arrivals…</p>
                ) : arrivals.length === 0 ? (
                  <p className="muted small">No upcoming arrivals predicted right now.</p>
                ) : (
                  <ul className="arrivals">
                    {arrivals.map((p) => {
                      const label = countdown(p.time, now)
                      return (
                        <li key={p.id} className="arrival">
                          <LinePill routeId={p.routeId} route={routes[p.routeId]} />
                          <span className="arrival-headsign">
                            {p.headsign}
                            {p.status && <span className="muted small"> · {p.status}</span>}
                          </span>
                          <span className={`arrival-time ${label === 'Now' ? 'arrival-now' : ''}`}>{label}</span>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </article>
            )
          })}
        </section>
      )}
      {predictionsFeed.error && <p className="error-banner">{predictionsFeed.error}</p>}
    </div>
  )
}
