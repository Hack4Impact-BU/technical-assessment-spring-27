// CommutePage.tsx — "My Commute": bookmark stations and watch live arrival countdowns.
// Saved stations live in localStorage (see useSavedStations), so they survive page reloads.

import { useCallback, useState } from 'react'
import { fetchPredictions, fetchStations } from '../api/mbta'
import type { Station } from '../api/types'
import { Icon } from '../components/Icons'
import { LinePill } from '../components/LinePill'
import { useTransit } from '../context/transit'
import { useNow } from '../hooks/useNow'
import { usePolledResource } from '../hooks/usePolledResource'
import { MAX_SAVED, useSavedStations } from '../hooks/useSavedStations'
import { countdown } from '../lib/format'

// One-tap suggestions for BU students, shown until something is saved.
const QUICK_PICKS = ['place-bucen', 'place-buest', 'place-kencl', 'place-pktrm', 'place-sstat']

// The station list never changes, so it's fetched at most once per visit (shared, cached Promise).
// No abort signal on purpose: this shared request shouldn't be cancelled when one page unmounts.
let stationsPromise: Promise<Station[]> | null = null
function loadStations() {
  if (!stationsPromise) {
    stationsPromise = fetchStations()
    stationsPromise.catch(() => (stationsPromise = null)) // failed → try again next time
  }
  return stationsPromise
}

export default function CommutePage() {
  const { routes, live, refreshToken } = useTransit()
  const { savedIds, add, remove } = useSavedStations()
  const [query, setQuery] = useState('')
  const now = useNow(1000) // re-render every second so countdowns tick

  const stations = usePolledResource(loadStations).data ?? []
  const stationById = new Map(stations.map((s) => [s.id, s]))

  // useCallback keeps the same function until the saved list changes, so usePolledResource
  // doesn't think the loader changed (and refetch) on every render.
  const savedKey = savedIds.join(',')
  const loadPredictions = useCallback((signal: AbortSignal) => fetchPredictions(savedKey.split(',').filter(Boolean), signal), [savedKey])
  const predictions = usePolledResource(loadPredictions, {
    intervalMs: live ? 30_000 : null,
    refreshToken,
    enabled: savedIds.length > 0,
  })

  const q = query.trim().toLowerCase()
  const results = q ? stations.filter((s) => s.name.toLowerCase().includes(q) && !savedIds.includes(s.id)).slice(0, 8) : []
  const quickPicks = savedIds.length ? [] : QUICK_PICKS.map((id) => stationById.get(id)).filter((s) => s !== undefined)
  const full = savedIds.length >= MAX_SAVED

  return (
    <>
      <section className="card commute-search">
        <h2 className="section-title">My Commute</h2>
        <p className="section-sub">Save up to {MAX_SAVED} stations for live arrival countdowns. Stored on this device, no account needed.</p>

        <label className="search">
          <Icon name="search" size={16} />
          <input
            type="search"
            placeholder={full ? `Maximum of ${MAX_SAVED} saved. Remove one to add another.` : 'Find a station (e.g. Kenmore, Park Street)…'}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            disabled={full}
            aria-label="Search stations"
          />
        </label>

        {q && (
          <ul className="station-results">
            {results.length === 0 && <li className="muted">No stations match "{query}".</li>}
            {results.map((s) => (
              <li key={s.id}>
                <button
                  onClick={() => {
                    add(s.id)
                    setQuery('')
                  }}
                >
                  <span><b>{s.name}</b> <span className="muted">{s.municipality}</span></span>
                  <Icon name="plus" size={16} />
                </button>
              </li>
            ))}
          </ul>
        )}

        {quickPicks.length > 0 && (
          <div className="pill-list quick-picks">
            <span className="muted">Quick add:</span>
            {quickPicks.map((s) => (
              <button key={s.id} className="chip chip-ghost" onClick={() => add(s.id)}>
                <Icon name="plus" size={14} /> {s.name}
              </button>
            ))}
          </div>
        )}
      </section>

      {savedIds.length === 0 && <p className="empty card">No saved stations yet. Search above or tap a quick pick to start your commute board.</p>}

      <div className="commute-grid">
        {savedIds.map((id) => {
          // This station's next arrivals, skipping any more than 30s in the past (already left).
          const arrivals = (predictions.data ?? [])
            .filter((p) => p.stationId === id && new Date(p.time).getTime() > now.getTime() - 30_000)
            .slice(0, 6)
          const station = stationById.get(id)

          return (
            <article key={id} className="card commute-card">
              <header>
                <div>
                  <h3>{station?.name ?? id}</h3>
                  <span className="muted">{station?.municipality}</span>
                </div>
                <button className="icon-button small" onClick={() => remove(id)} aria-label={`Remove ${station?.name ?? id}`}>
                  <Icon name="close" size={16} />
                </button>
              </header>

              {arrivals.length === 0 ? (
                <p className="muted">{predictions.loading ? 'Checking arrivals…' : 'No upcoming arrivals predicted right now.'}</p>
              ) : (
                <ul className="arrivals">
                  {arrivals.map((p) => {
                    const label = countdown(p.time, now)
                    return (
                      <li key={p.id}>
                        <LinePill routeId={p.routeId} route={routes[p.routeId]} />
                        <span>
                          {p.headsign}
                          {p.status && <span className="muted"> · {p.status}</span>}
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
      </div>
      {predictions.error && <p className="error-banner">{predictions.error}</p>}
    </>
  )
}
