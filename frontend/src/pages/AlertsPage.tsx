// AlertsPage.tsx — a sortable table of every active service alert (respects line filter + search).
// On phones, CSS turns each table row into a card.

import { useMemo, useState } from 'react'
import { LinePill } from '../components/LinePill'
import { useTransit } from '../context/transit'
import { useNow } from '../hooks/useNow'
import { humanize, shortDateTime, timeAgo } from '../lib/format'

type SortKey = 'severity' | 'updated' | 'effect'

function severityClass(severity: number): string {
  if (severity >= 7) return 'sev-high'
  if (severity >= 4) return 'sev-med'
  return 'sev-low'
}

export function AlertsPage() {
  const { visibleAlerts, routes, loading } = useTransit()
  const [sortKey, setSortKey] = useState<SortKey>('severity')
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const now = useNow(30_000)

  // Sort a COPY ([...array]) so we never mutate the shared data from context.
  const sorted = useMemo(() => {
    const copy = [...visibleAlerts]
    if (sortKey === 'severity') copy.sort((a, b) => b.severity - a.severity)
    if (sortKey === 'updated') copy.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    if (sortKey === 'effect') copy.sort((a, b) => a.effect.localeCompare(b.effect))
    return copy
  }, [visibleAlerts, sortKey])

  const severeCount = visibleAlerts.filter((a) => a.severity >= 7).length
  const routesHit = new Set(visibleAlerts.flatMap((a) => a.routeIds)).size

  // A helper that returns a clickable column header showing which column is sorted.
  // (A plain function we call, not a component defined inside a component, which would remount every render.)
  const sortHeader = (k: SortKey, label: string) => (
    <th aria-sort={sortKey === k ? 'descending' : 'none'}>
      <button className={`sort-btn ${sortKey === k ? 'sorted' : ''}`} onClick={() => setSortKey(k)}>
        {label} {sortKey === k ? '▾' : ''}
      </button>
    </th>
  )

  return (
    <div className="alerts-page">
      <div className="stat-row">
        <div className="stat card">
          <span className="stat-value">{visibleAlerts.length}</span>
          <span className="stat-label">active alerts</span>
        </div>
        <div className="stat card">
          <span className="stat-value sev-text-high">{severeCount}</span>
          <span className="stat-label">severe (7+/10)</span>
        </div>
        <div className="stat card">
          <span className="stat-value">{routesHit}</span>
          <span className="stat-label">routes affected</span>
        </div>
      </div>

      <div className="card table-card">
        {loading && visibleAlerts.length === 0 ? (
          <p className="empty">Loading alerts…</p>
        ) : sorted.length === 0 ? (
          <p className="empty">No alerts match your filters. Enjoy the peace while it lasts. 🎉</p>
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
                        {alert.routeIds.slice(0, 4).map((id) => (
                          <LinePill key={id} routeId={id} route={routes[id]} />
                        ))}
                        {alert.routeIds.length > 4 && <span className="more">+{alert.routeIds.length - 4}</span>}
                      </div>
                    </td>
                    <td data-label="Effect">{humanize(alert.effect)}</td>
                    <td data-label="Details" className="alert-text">
                      <button className="alert-header" onClick={() => setExpandedId(expanded ? null : alert.id)} aria-expanded={expanded}>
                        {alert.header}
                      </button>
                      {expanded && (
                        <div className="alert-more">
                          {alert.description && <p>{alert.description}</p>}
                          <p className="muted">
                            Cause: {humanize(alert.cause)}
                            {alert.activeUntil ? ` · Until ${shortDateTime(alert.activeUntil)}` : ''}
                          </p>
                        </div>
                      )}
                    </td>
                    <td data-label="Updated" className="muted nowrap">
                      {timeAgo(alert.updatedAt, now)}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
