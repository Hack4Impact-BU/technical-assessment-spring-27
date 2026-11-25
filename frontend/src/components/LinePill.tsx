// LinePill.tsx — a small colored label for a route, e.g. [Red Line] or [57] for a bus.
// Reused in the map popup, alerts table, and My Commute.

import type { Route } from '../api/types'
import { LINE_BY_ID, lineForRoute } from '../lib/lines'

export function LinePill({ routeId, route }: { routeId: string; route?: Route }) {
  const line = LINE_BY_ID[lineForRoute(routeId)]
  // Buses show their number ("57"); trains show their name ("Green Line D").
  const label = route ? route.shortName || route.longName : routeId
  return (
    <span className="line-pill" style={{ background: line.color, color: line.textColor }}>
      {label}
    </span>
  )
}
