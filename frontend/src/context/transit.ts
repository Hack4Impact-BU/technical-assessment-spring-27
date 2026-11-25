// transit.ts — the shared "transit data" context and the hook to read it.
//
// React Context shares a value with ANY component inside its Provider, without passing props
// through every layer ("prop drilling"). Every page reads live data and filters from here,
// so switching tabs never refetches and the filters you pick apply everywhere.
// (The Provider component lives in TransitProvider.tsx.)

import { createContext, useContext } from 'react'
import type { Alert, Route, Vehicle } from '../api/types'
import type { FeedMode } from '../hooks/useVehicles'
import type { LineId } from '../lib/lines'

export interface TransitValue {
  routes: Record<string, Route> // lookup by route id: routes["Red"]
  vehicles: Vehicle[] // every vehicle
  visibleVehicles: Vehicle[] // after line filter + search
  alerts: Alert[] // every active alert
  visibleAlerts: Alert[] // after line filter + search
  loading: boolean
  errors: string[]

  selectedLines: LineId[]
  setSelectedLines: (lines: LineId[]) => void
  search: string
  setSearch: (value: string) => void

  live: boolean
  setLive: (value: boolean) => void
  feedMode: FeedMode
  lastUpdated: Date | null
  refresh: () => void
  refreshToken: number // goes up on every Refresh click; other data hooks can watch it
}

export const TransitContext = createContext<TransitValue | null>(null)

export function useTransit(): TransitValue {
  const value = useContext(TransitContext)
  if (!value) throw new Error('useTransit must be used inside <TransitProvider>')
  return value
}
