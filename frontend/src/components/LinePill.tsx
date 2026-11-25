// LinePill.tsx — a small label in a route's line color, e.g. [Red], [Green D], [57].

import type { Route } from '../api/types'
import { LINE_BY_ID, lineForRoute } from '../lib/lines'

export function LinePill({ routeId, route }: { routeId: string; route?: Route }) {
  const line = LINE_BY_ID[lineForRoute(routeId)]
  // Buses (type 3) show their number; trains show a shortened name ("Green Line D" → "Green D").
  const label = !route ? routeId : route.type === 3 ? route.shortName : route.longName.replace(' Line', '')
  return (
    <span className="line-pill" style={{ background: line.color, color: line.textColor }}>
      {label}
    </span>
  )
}
