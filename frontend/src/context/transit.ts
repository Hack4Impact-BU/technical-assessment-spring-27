// transit.ts — the shared "transit data" context + its hook.
// Every page (map, alerts, analytics, commute) reads live data and filters from here,
// so switching tabs never refetches and the filters you pick stay applied everywhere.

import { createContext, useContext } from 'react'
import type { Alert, Route, Vehicle } from '../api/types'
import type { FeedMode } from '../hooks/useVehicles'
import type { LineId } from '../lib/lines'

export interface TransitValue {
  // data
  routes: Record<string, Route> // lookup by route id
  vehicles: Vehicle[] // every vehicle
  visibleVehicles: Vehicle[] // after line filter + search
  alerts: Alert[] // every active alert
  visibleAlerts: Alert[] // after line filter + search
  loading: boolean
  errors: string[]

  // filters
  selectedLines: LineId[]
  toggleLine: (line: LineId) => void
  search: string
  setSearch: (value: string) => void

  // live updates
  live: boolean
  setLive: (value: boolean) => void
  feedMode: FeedMode
  lastUpdated: Date | null
  refresh: () => void
  refreshToken: number // increases on every Refresh click; other hooks can watch it
}

export const TransitContext = createContext<TransitValue | null>(null)

export function useTransit(): TransitValue {
  const value = useContext(TransitContext)
  if (!value) throw new Error('useTransit must be used inside <TransitProvider>')
  return value
}
