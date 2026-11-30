// TransitProvider.tsx — loads the shared live data once, applies the filters, and shares the result.

import { useMemo, useState, type ReactNode } from 'react'
import { fetchAlerts, fetchRoutes } from '../api/mbta'
import type { Route } from '../api/types'
import { usePolledResource } from '../hooks/usePolledResource'
import { useVehicles } from '../hooks/useVehicles'
import { linesForAlert } from '../lib/chaos'
import { DEFAULT_LINES, lineForRoute } from '../lib/lines'
import { TransitContext } from './transit'

export function TransitProvider({ children }: { children: ReactNode }) {
  const [selectedLines, setSelectedLines] = useState(DEFAULT_LINES)
  const [search, setSearch] = useState('')
  const [live, setLive] = useState(true)
  const [refreshToken, setRefreshToken] = useState(0) // bumping this = "reload everything now"

  const vehicleFeed = useVehicles(live, refreshToken)
  const alertsFeed = usePolledResource(fetchAlerts, { intervalMs: live ? 60_000 : null, refreshToken })
  const routesFeed = usePolledResource(fetchRoutes, { refreshToken }) // routes rarely change: load once (+ on Refresh)

  // useMemo caches a computed value and only recomputes when its dependencies change.
  const routes = useMemo(
    () => Object.fromEntries((routesFeed.data ?? []).map((r) => [r.id, r])) as Record<string, Route>,
    [routesFeed.data],
  )
  const alerts = useMemo(() => alertsFeed.data ?? [], [alertsFeed.data])
  const query = search.trim().toLowerCase()

  // Searchable text for a route: id + names, e.g. "green-d green line d d".
  const routeText = (id: string) => `${id} ${routes[id]?.longName ?? ''} ${routes[id]?.shortName ?? ''}`.toLowerCase()

  const visibleVehicles = vehicleFeed.vehicles.filter(
    (v) => selectedLines.includes(lineForRoute(v.routeId)) && `${routeText(v.routeId)} ${v.label}`.includes(query),
  )

  const visibleAlerts = alerts.filter((a) => {
    const lines = linesForAlert(a)
    const lineOk = lines.length === 0 || lines.some((l) => selectedLines.includes(l)) // systemwide alerts always show
    const text = `${a.header} ${a.effect} ${a.routeIds.map(routeText).join(' ')}`.toLowerCase()
    return lineOk && text.includes(query)
  })

  const errors = [vehicleFeed.error, alertsFeed.error, routesFeed.error].filter((e): e is string => !!e)

  return (
    <TransitContext.Provider
      value={{
        routes,
        vehicles: vehicleFeed.vehicles,
        visibleVehicles,
        alerts,
        visibleAlerts,
        loading: vehicleFeed.lastUpdated === null && errors.length === 0,
        errors: [...new Set(errors)],
        selectedLines,
        setSelectedLines,
        search,
        setSearch,
        live,
        setLive,
        feedMode: vehicleFeed.mode,
        lastUpdated: vehicleFeed.lastUpdated,
        refresh: () => setRefreshToken((t) => t + 1),
        refreshToken,
      }}
    >
      {children}
    </TransitContext.Provider>
  )
}
