// FilterBar.tsx — line filter chips, search box, Refresh button, Live toggle, and feed status.
// All of it reads/writes the shared TransitContext, so every view respects the same filters.

import type { CSSProperties } from 'react'
import { useMemo } from 'react'
import { HAS_API_KEY } from '../api/mbta'
import { useTransit } from '../context/transit'
import { useNow } from '../hooks/useNow'
import { timeAgo } from '../lib/format'
import { LINES, lineForRoute, type LineId } from '../lib/lines'
import { RefreshIcon, SearchIcon } from './Icons'

/** compact = hide the line chips and search (used on My Commute, where they don't apply). */
export function FilterBar({ compact = false }: { compact?: boolean }) {
  const { vehicles, selectedLines, toggleLine, search, setSearch, live, setLive, feedMode, lastUpdated, refresh } =
    useTransit()
  const now = useNow(1000)

  // How many vehicles are on each line right now (shown inside each chip).
  const counts = useMemo(() => {
    const result: Partial<Record<LineId, number>> = {}
    for (const v of vehicles) {
      const line = lineForRoute(v.routeId)
      result[line] = (result[line] ?? 0) + 1
    }
    return result
  }, [vehicles])

  const feedLabel =
    feedMode === 'stream' ? 'Streaming live' : feedMode === 'polling' ? 'Auto-refresh every 15s' : 'Paused'

  const chips = (
    <div className="chips" role="group" aria-label="Filter by line">
      {LINES.map((line) => {
        const on = selectedLines.includes(line.id)
        return (
          <button
            key={line.id}
            className={`chip ${on ? 'chip-on' : ''}`}
            aria-pressed={on}
            onClick={() => toggleLine(line.id)}
            // CSS custom properties let one stylesheet color each chip differently.
            style={{ '--line': line.color, '--line-text': line.textColor } as CSSProperties}
          >
            <span className="chip-dot" />
            {line.name}
            <span className="chip-count">{counts[line.id] ?? 0}</span>
          </button>
        )
      })}
    </div>
  )

  const searchBox = (
    <label className="search">
      <SearchIcon />
      <input
        type="search"
        placeholder="Search routes, vehicles, alerts…"
        value={search} // "controlled input": React state is the single source of truth
        onChange={(e) => setSearch(e.target.value)}
        aria-label="Search"
      />
    </label>
  )

  return (
    <section className="filter-bar" aria-label="Filters">
      {!compact && chips}

      <div className="controls">
        {!compact && searchBox}

        <button className="btn" onClick={refresh} title="Fetch the latest data now">
          <RefreshIcon /> Refresh
        </button>

        <label className="switch" title="Turn live updates on or off">
          <input type="checkbox" checked={live} onChange={(e) => setLive(e.target.checked)} />
          <span className="switch-track" aria-hidden="true" />
          Live
        </label>

        <span
          className={`feed-status feed-${feedMode}`}
          title={HAS_API_KEY ? '' : 'Add an MBTA API key to enable live streaming'}
        >
          <span className="feed-dot" />
          {feedLabel}
          {lastUpdated ? ` · updated ${timeAgo(lastUpdated, now)}` : ' · loading…'}
        </span>
      </div>
    </section>
  )
}
