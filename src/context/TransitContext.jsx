import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { fetchAlerts, fetchRoutes, fetchShapes, fetchVehicles } from '../api/mbta'
import { usePolling } from '../hooks/usePolling'
import { LINES, lineForRoute } from '../constants/lines'

const VEHICLE_INTERVAL = 15_000
const ALERT_INTERVAL = 60_000

const TransitContext = createContext(null)

// Alerts that are already in effect (not just announced for later).
export function isActive(alert) {
  return alert.lifecycle !== 'UPCOMING'
}

// Chaos score: 0–100. Severity is squared so one suspension outweighs
// a pile of parking notices, then squashed so the score never exceeds 100.
export function chaosScore(alerts, scale = 400) {
  const load = alerts.filter(isActive).reduce((sum, a) => sum + a.severity ** 2, 0)
  return Math.round(100 * (1 - Math.exp(-load / scale)))
}

export function chaosLabel(score) {
  if (score < 20) return 'Smooth sailing'
  if (score < 40) return 'Mild mayhem'
  if (score < 60) return 'Classic T'
  if (score < 80) return 'Pure chaos'
  return 'Full meltdown'
}

function alertLines(alert) {
  return new Set(alert.routes.map((r) => lineForRoute(r)?.id).filter(Boolean))
}

export function TransitProvider({ children }) {
  const [autoRefresh, setAutoRefresh] = useState(true)
  const [selectedLines, setSelectedLines] = useState(() => new Set(LINES.map((l) => l.id)))
  const [search, setSearch] = useState('')

  // Routes and shapes are static, so they load once (polling disabled).
  const routes = usePolling(fetchRoutes, 0, false)
  const shapes = usePolling(fetchShapes, 0, false)
  const vehicles = usePolling(fetchVehicles, VEHICLE_INTERVAL, autoRefresh)
  const alerts = usePolling(fetchAlerts, ALERT_INTERVAL, autoRefresh)

  const toggleLine = useCallback((id) => {
    setSelectedLines((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }, [])

  const selectAllLines = useCallback(() => setSelectedLines(new Set(LINES.map((l) => l.id))), [])

  const refreshAll = useCallback(() => {
    vehicles.refresh()
    alerts.refresh()
  }, [vehicles.refresh, alerts.refresh]) // eslint-disable-line react-hooks/exhaustive-deps

  const query = search.trim().toLowerCase()

  const filteredVehicles = useMemo(() => {
    const list = vehicles.data ?? []
    const routeInfo = routes.data ?? {}
    return list.filter((v) => {
      const line = lineForRoute(v.routeId)
      if (!line || !selectedLines.has(line.id)) return false
      if (!query) return true
      const r = routeInfo[v.routeId]
      return [v.stopName, v.headsign, v.label, r?.name, r?.shortName, line.label]
        .filter(Boolean)
        .some((s) => s.toLowerCase().includes(query))
    })
  }, [vehicles.data, routes.data, selectedLines, query])

  const filteredAlerts = useMemo(() => {
    const list = alerts.data ?? []
    return list.filter((a) => {
      const lines = alertLines(a)
      if (![...lines].some((id) => selectedLines.has(id))) return false
      if (!query) return true
      return [a.header, a.effect, ...a.routes].some((s) => s?.toLowerCase().includes(query))
    })
  }, [alerts.data, selectedLines, query])

  const score = useMemo(() => chaosScore(alerts.data ?? []), [alerts.data])

  const value = {
    routes: routes.data ?? {},
    shapes: shapes.data ?? [],
    vehicles: vehicles.data ?? [],
    alerts: alerts.data ?? [],
    filteredVehicles,
    filteredAlerts,
    score,
    loading: vehicles.loading || alerts.loading,
    error: vehicles.error || alerts.error || routes.error,
    lastUpdated: vehicles.lastUpdated,
    autoRefresh,
    setAutoRefresh,
    refreshAll,
    selectedLines,
    toggleLine,
    selectAllLines,
    search,
    setSearch,
    alertLines,
  }

  return <TransitContext.Provider value={value}>{children}</TransitContext.Provider>
}

export function useTransit() {
  const ctx = useContext(TransitContext)
  if (!ctx) throw new Error('useTransit must be used inside <TransitProvider>')
  return ctx
}
