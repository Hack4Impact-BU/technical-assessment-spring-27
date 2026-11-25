// TransitProvider.tsx — loads all shared live data once, applies filters, and shares the result.

import { useMemo, useState, type ReactNode } from 'react'
import { fetchAlerts, fetchRoutes } from '../api/mbta'
import type { Alert, Route, Vehicle } from '../api/types'
import { usePolledResource } from '../hooks/usePolledResource'
import { useVehicles } from '../hooks/useVehicles'
import { linesForAlert } from '../lib/chaos'
import { DEFAULT_LINES, lineForRoute, type LineId } from '../lib/lines'
import { TransitContext } from './transit'

const ALERTS_INTERVAL_MS = 60_000

export function TransitProvider({ children }: { children: ReactNode }) {
  // ----- state owned here -----
  const [selectedLines, setSelectedLines] = useState<LineId[]>(DEFAULT_LINES)
  const [search, setSearch] = useState('')
  const [live, setLive] = useState(true)
  // Changing this number tells every data hook "reload now".
  const [refreshToken, setRefreshToken] = useState(0)

  // ----- data -----
  const vehicleFeed = useVehicles(live, refreshToken)
  const alertsFeed = usePolledResource(fetchAlerts, {
    intervalMs: live ? ALERTS_INTERVAL_MS : null,
    refreshToken,
  })
  const routesFeed = usePolledResource(fetchRoutes) // routes basically never change: load once

  // Turn the routes array into an object keyed by id: routes["Red"] → Red route.
  // useMemo caches the result so we only rebuild it when the routes data changes.
  const routes = useMemo(() => {
    const byId: Record<string, Route> = {}
    for (const route of routesFeed.data ?? []) byId[route.id] = route
    return byId
  }, [routesFeed.data])

  const alerts = useMemo(() => alertsFeed.data ?? [], [alertsFeed.data])
  const query = search.trim().toLowerCase()

  // ----- filtering -----
  const visibleVehicles = useMemo(
    () =>
      vehicleFeed.vehicles.filter(
        (v) => selectedLines.includes(lineForRoute(v.routeId)) && vehicleMatches(v, routes[v.routeId], query),
      ),
    [vehicleFeed.vehicles, selectedLines, routes, query],
  )

  const visibleAlerts = useMemo(
    () =>
      alerts.filter((a) => {
        const lines = linesForAlert(a)
        // System-wide alerts (no specific route) are always shown.
        const lineOk = lines.length === 0 || lines.some((l) => selectedLines.includes(l))
        return lineOk && alertMatches(a, routes, query)
      }),
    [alerts, selectedLines, routes, query],
  )

  const toggleLine = (line: LineId) =>
    setSelectedLines((prev) => (prev.includes(line) ? prev.filter((l) => l !== line) : [...prev, line]))

  const errors = [vehicleFeed.error, alertsFeed.error, routesFeed.error].filter((e): e is string => !!e)

  const value = {
    routes,
    vehicles: vehicleFeed.vehicles,
    visibleVehicles,
    alerts,
    visibleAlerts,
    loading: routesFeed.loading || (vehicleFeed.lastUpdated === null && errors.length === 0),
    errors: [...new Set(errors)],
    selectedLines,
    toggleLine,
    search,
    setSearch,
    live,
    setLive,
    feedMode: vehicleFeed.mode,
    lastUpdated: vehicleFeed.lastUpdated,
    refresh: () => setRefreshToken((t) => t + 1),
    refreshToken,
  }

  return <TransitContext.Provider value={value}>{children}</TransitContext.Provider>
}

// ----- search helpers -----

function vehicleMatches(vehicle: Vehicle, route: Route | undefined, query: string): boolean {
  if (!query) return true
  const haystack = [vehicle.routeId, vehicle.label, route?.longName, route?.shortName].join(' ').toLowerCase()
  return haystack.includes(query)
}

function alertMatches(alert: Alert, routes: Record<string, Route>, query: string): boolean {
  if (!query) return true
  const routeNames = alert.routeIds.map((id) => `${id} ${routes[id]?.longName ?? ''} ${routes[id]?.shortName ?? ''}`)
  return [alert.header, alert.effect, ...routeNames].join(' ').toLowerCase().includes(query)
}
