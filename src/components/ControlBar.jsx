import { useEffect, useState } from 'react'
import { LINES } from '../constants/lines'
import { useTransit } from '../context/TransitContext'

function useSecondsSince(date) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])
  return date ? Math.max(0, Math.round((now - date.getTime()) / 1000)) : null
}

export default function ControlBar() {
  const {
    selectedLines, toggleLine, selectAllLines, search, setSearch,
    autoRefresh, setAutoRefresh, refreshAll, loading, lastUpdated, error,
  } = useTransit()
  const seconds = useSecondsSince(lastUpdated)
  const allSelected = selectedLines.size === LINES.length

  return (
    <div className="controls">
      <div className="chips" role="group" aria-label="Filter by line">
        <button type="button" className={`chip chip-all${allSelected ? ' on' : ''}`} onClick={selectAllLines}>
          All
        </button>
        {LINES.map((line) => (
          <button
            key={line.id}
            type="button"
            className={`chip${selectedLines.has(line.id) ? ' on' : ''}`}
            style={{ '--line': line.color }}
            aria-pressed={selectedLines.has(line.id)}
            onClick={() => toggleLine(line.id)}
          >
            <span className="dot" />
            {line.label}
          </button>
        ))}
      </div>

      <div className="controls-right">
        <label className="search">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input
            type="search"
            placeholder="Search stop, destination, alert…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search"
          />
        </label>

        <button type="button" className={`icon-btn${loading ? ' spinning' : ''}`} onClick={refreshAll} title="Refresh now" aria-label="Refresh now">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.3 5.7" /><path d="M20 4v7h-7" /></svg>
        </button>

        <label className="toggle" title="Auto-refresh vehicles every 15s and alerts every 60s">
          <input type="checkbox" checked={autoRefresh} onChange={(e) => setAutoRefresh(e.target.checked)} />
          <span className="toggle-track"><span className="toggle-thumb" /></span>
          <span className="toggle-text">Auto</span>
        </label>

        <span className={`status${error ? ' err' : ''}`}>
          {error ? (
            error
          ) : (
            <>
              <span className={`live-dot${autoRefresh ? ' on' : ''}`} />
              {seconds == null ? 'Loading…' : `Updated ${seconds}s ago`}
            </>
          )}
        </span>
      </div>
    </div>
  )
}
