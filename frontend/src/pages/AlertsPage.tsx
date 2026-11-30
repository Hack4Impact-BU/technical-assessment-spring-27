// AlertsPage.tsx — a sortable table of every active service alert (respects line filter + search).
// On phones, CSS turns each table row into a card.

import { useState } from 'react'
import type { Alert } from '../api/types'
import { LinePill } from '../components/LinePill'
import { useTransit } from '../context/transit'
import { useNow } from '../hooks/useNow'
import { humanize, shortDateTime, timeAgo } from '../lib/format'

// Each sort option is a "compare" function for Array.sort: negative = a first, positive = b first.
const SORTS = {
  severity: (a: Alert, b: Alert) => b.severity - a.severity,
  effect: (a: Alert, b: Alert) => a.effect.localeCompare(b.effect),
  updated: (a: Alert, b: Alert) => b.updatedAt.localeCompare(a.updatedAt),
}
type SortKey = keyof typeof SORTS

const severityClass = (s: number) => (s >= 7 ? 'sev-high' : s >= 4 ? 'sev-med' : 'sev-low')

export default function AlertsPage() {
  const { visibleAlerts, routes, loading } = useTransit()
  const [sortKey, setSortKey] = useState<SortKey>('severity')
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const now = useNow(30_000)

  const sorted = [...visibleAlerts].sort(SORTS[sortKey]) // sort a COPY: never mutate shared data
  const severeCount = visibleAlerts.filter((a) => a.severity >= 7).length
  const routesHit = new Set(visibleAlerts.flatMap((a) => a.routeIds)).size

  // Returns a clickable column header. (A plain helper function, not a component, so it doesn't remount.)
  const sortHeader = (key: SortKey, label: string) => (
    <th aria-sort={sortKey === key ? 'descending' : 'none'}>
      <button className={`sort-btn ${sortKey === key ? 'sorted' : ''}`} onClick={() => setSortKey(key)}>
        {label} {sortKey === key && '▾'}
      </button>
    </th>
  )

  return (
    <>
      <div className="stat-row">
        <div className="stat card"><b>{visibleAlerts.length}</b> active alerts</div>
        <div className="stat card"><b className="sev-text-high">{severeCount}</b> severe (7+ of 10)</div>
        <div className="stat card"><b>{routesHit}</b> routes affected</div>
      </div>

      <div className="card table-card">
        {sorted.length === 0 ? (
          <p className="empty">{loading ? 'Loading alerts…' : 'No alerts match your filters. Enjoy the peace while it lasts. 🎉'}</p>
        ) : (
          <table className="alerts-table">
            <thead>
              <tr>
                {sortHeader('severity', 'Severity')}
                <th>Lines</th>
                {sortHeader('effect', 'Effect')}
                <th>What's happening</th>
                {sortHeader('updated', 'Updated')}
              </tr>
            </thead>
            <tbody>
              {sorted.map((alert) => {
                const expanded = expandedId === alert.id
                return (
                  <tr key={alert.id}>
                    <td data-label="Severity">
                      <span className={`sev-badge ${severityClass(alert.severity)}`}>{alert.severity}/10</span>
                    </td>
                    <td data-label="Lines">
                      <div className="pill-list">
                        {alert.routeIds.length === 0 && <span className="muted">Systemwide</span>}
                        {alert.routeIds.slice(0, 4).map((id) => <LinePill key={id} routeId={id} route={routes[id]} />)}
                        {alert.routeIds.length > 4 && <span className="muted">+{alert.routeIds.length - 4}</span>}
                      </div>
                    </td>
                    <td data-label="Effect">{humanize(alert.effect)}</td>
                    <td data-label="Details">
                      <button className="alert-header" onClick={() => setExpandedId(expanded ? null : alert.id)} aria-expanded={expanded}>
                        {alert.header}
                      </button>
                      {expanded && (
                        <div className="alert-more">
                          {alert.description && <p>{alert.description}</p>}
                          <p className="muted">
                            Cause: {humanize(alert.cause)}
                            {alert.activeUntil && ` · Until ${shortDateTime(alert.activeUntil)}`}
                          </p>
                        </div>
                      )}
                    </td>
                    <td data-label="Updated" className="muted">{timeAgo(alert.updatedAt, now)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>
    </>
  )
}
