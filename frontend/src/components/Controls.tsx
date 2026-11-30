// Controls.tsx — the two control bars, both reading/writing the shared TransitContext:
//   <LiveControls/>  Refresh button, Live on/off switch, and how fresh the data is
//   <LineFilters/>   one chip per line (with a vehicle count) + Clear/Reset + search box

import type { CSSProperties } from 'react'
import { HAS_API_KEY } from '../api/mbta'
import { useTransit } from '../context/transit'
import { useNow } from '../hooks/useNow'
import { timeAgo } from '../lib/format'
import { DEFAULT_LINES, LINES, lineForRoute, type LineId } from '../lib/lines'
import { Icon } from './Icons'

const FEED_LABEL = { stream: 'Streaming live', polling: 'Auto-refresh every 15s', paused: 'Paused' }

export function LiveControls() {
  const { live, setLive, feedMode, lastUpdated, refresh } = useTransit()
  const now = useNow(1000) // re-render every second so "updated 5s ago" ticks

  return (
    <div className="controls">
      <span className={`feed-status feed-${feedMode}`} title={HAS_API_KEY ? '' : 'Add an MBTA API key to enable live streaming'}>
        <span className="feed-dot" />
        {FEED_LABEL[feedMode]} · {lastUpdated ? `updated ${timeAgo(lastUpdated, now)}` : 'loading…'}
      </span>
      <label className="switch">
        <input type="checkbox" checked={live} onChange={(e) => setLive(e.target.checked)} />
        <span className="switch-track" aria-hidden="true" />
        Live
      </label>
      <button className="btn" onClick={refresh} title="Fetch the latest data now">
        <Icon name="refresh" size={16} /> Refresh
      </button>
    </div>
  )
}

export function LineFilters() {
  const { vehicles, selectedLines, setSelectedLines, search, setSearch } = useTransit()

  const toggle = (id: LineId) =>
    setSelectedLines(selectedLines.includes(id) ? selectedLines.filter((l) => l !== id) : [...selectedLines, id])

  return (
    <section className="filters" aria-label="Filters">
      <div className="chips" role="group" aria-label="Filter by line">
        {LINES.map((line) => (
          <button
            key={line.id}
            className="chip"
            aria-pressed={selectedLines.includes(line.id)}
            onClick={() => toggle(line.id)}
            // CSS custom properties let one stylesheet color every chip differently.
            style={{ '--line': line.color, '--line-text': line.textColor } as CSSProperties}
          >
            <span className="chip-dot" />
            {line.name.replace(' Line', '')}
            <span className="chip-count">{vehicles.filter((v) => lineForRoute(v.routeId) === line.id).length}</span>
          </button>
        ))}
        <button className="chip chip-ghost" onClick={() => setSelectedLines(selectedLines.length ? [] : DEFAULT_LINES)}>
          {selectedLines.length ? 'Clear' : 'Reset'}
        </button>
      </div>

      <label className="search">
        <Icon name="search" size={16} />
        <input
          type="search"
          placeholder="Search routes, vehicles, alerts…"
          value={search} // "controlled input": React state is the single source of truth
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search"
        />
      </label>
    </section>
  )
}
