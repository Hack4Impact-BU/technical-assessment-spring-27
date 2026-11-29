import { useMemo, useState } from 'react'
import { CHART_COLORS, lineForRoute } from '../constants/lines'
import { isActive, useTransit } from '../context/TransitContext'

const SORTS = {
  severity: (a, b) => b.severity - a.severity,
  recent: (a, b) => new Date(b.updatedAt) - new Date(a.updatedAt),
  line: (a, b) => (a.routes[0] ?? '').localeCompare(b.routes[0] ?? ''),
}

function severityLevel(sev) {
  if (sev >= 7) return { cls: 'critical', text: 'Severe' }
  if (sev >= 4) return { cls: 'serious', text: 'Moderate' }
  return { cls: 'minor', text: 'Minor' }
}

const prettify = (s) => s?.toLowerCase().replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase())

function formatDate(iso) {
  if (!iso) return 'Until further notice'
  return new Date(iso).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
}

// Collapse e.g. Green-B..E into a single "Green" pill, and show Silver routes by short name.
function routePills(routes, routeInfo) {
  const seen = new Map()
  for (const r of routes) {
    const line = lineForRoute(r)
    if (!line) continue
    const label = line.id === 'silver' ? routeInfo[r]?.shortName ?? 'SL' : line.label
    seen.set(label, CHART_COLORS[line.id])
  }
  return [...seen.entries()]
}

export default function Alerts() {
  const { filteredAlerts, routes } = useTransit()
  const [sort, setSort] = useState('severity')
  const [showUpcoming, setShowUpcoming] = useState(false)
  const [expanded, setExpanded] = useState(null)

  const rows = useMemo(
    () => filteredAlerts.filter((a) => showUpcoming || isActive(a)).sort(SORTS[sort]),
    [filteredAlerts, showUpcoming, sort],
  )
  const upcomingCount = filteredAlerts.filter((a) => !isActive(a)).length

  return (
    <section className="panel-view">
      <div className="panel-head">
        <div>
          <h2>Service Alerts</h2>
          <p className="muted">Delays, suspensions, detours, and station issues across the T right now.</p>
        </div>
        <div className="panel-tools">
          <label className="toggle small">
            <input type="checkbox" checked={showUpcoming} onChange={(e) => setShowUpcoming(e.target.checked)} />
            <span className="toggle-track"><span className="toggle-thumb" /></span>
            <span className="toggle-text">Include upcoming ({upcomingCount})</span>
          </label>
          <label className="select">
            Sort
            <select value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="severity">Most severe</option>
              <option value="recent">Recently updated</option>
              <option value="line">Line</option>
            </select>
          </label>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="empty">No alerts match. Enjoy it while it lasts 🎉</div>
      ) : (
        <div className="table-wrap">
          <table className="alerts-table">
            <thead>
              <tr>
                <th>Severity</th>
                <th>Line</th>
                <th>Effect</th>
                <th>Summary</th>
                <th>Active</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((a) => {
                const level = severityLevel(a.severity)
                const open = expanded === a.id
                return (
                  <tr key={a.id} className={open ? 'open' : ''} onClick={() => setExpanded(open ? null : a.id)}>
                    <td data-label="Severity">
                      <span className={`sev sev-${level.cls}`}>
                        <span className="sev-icon" aria-hidden="true">{level.cls === 'critical' ? '!' : level.cls === 'serious' ? '▲' : 'i'}</span>
                        {level.text} · {a.severity}
                      </span>
                    </td>
                    <td data-label="Line">
                      <div className="pills">
                        {routePills(a.routes, routes).map(([label, color]) => (
                          <span key={label} className="pill" style={{ '--line': color }}>{label}</span>
                        ))}
                      </div>
                    </td>
                    <td data-label="Effect">{prettify(a.effect)}{!isActive(a) && <span className="upcoming-tag">Upcoming</span>}</td>
                    <td data-label="Summary" className="summary">
                      <span>{a.header}</span>
                      {open && a.description && <p className="desc">{a.description}</p>}
                    </td>
                    <td data-label="Active" className="nowrap">
                      {formatDate(a.start)}
                      <span className="muted"> → {a.end ? formatDate(a.end) : 'TBD'}</span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="muted small-note">Tap a row for full details.</p>
    </section>
  )
}
