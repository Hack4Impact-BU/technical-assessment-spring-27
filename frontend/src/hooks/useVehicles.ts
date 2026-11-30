// useVehicles.ts — keeps an up-to-date list of every vehicle's position.
//
// Three modes:
//   "stream"  → Server-Sent Events: the MBTA *pushes* each change the moment it happens.
//               (Needs an API key; the MBTA rejects streams without one.)
//   "polling" → no key, or the stream broke: re-download the full list every 15 seconds.
//   "paused"  → Live is off: load once, then only when Refresh is clicked.

import { useEffect, useState } from 'react'
import { HAS_API_KEY, VEHICLE_PARAMS, buildUrl, fetchVehicles, toVehicle } from '../api/mbta'
import type { Vehicle } from '../api/types'
import { usePolledResource } from './usePolledResource'

export type FeedMode = 'stream' | 'polling' | 'paused'

export function useVehicles(live: boolean, refreshToken: number) {
  const [streamFailed, setStreamFailed] = useState(false)
  // Derived each render from state, so it can never be out of sync.
  const mode: FeedMode = !live ? 'paused' : HAS_API_KEY && !streamFailed ? 'stream' : 'polling'

  // Polling + paused reuse our generic hook (switched off while streaming).
  const polled = usePolledResource(fetchVehicles, {
    intervalMs: mode === 'polling' ? 15_000 : null,
    refreshToken,
    enabled: mode !== 'stream',
  })

  // Streaming.
  const [streamed, setStreamed] = useState<{ vehicles: Vehicle[]; at: Date } | null>(null)

  useEffect(() => {
    if (mode !== 'stream') return

    // Latest version of every vehicle, by id. Updates can arrive many times per second, so instead
    // of re-rendering on every event we mark the Map "dirty" and copy it into state once per second.
    const byId = new Map<string, Vehicle>()
    let dirty = false
    let failures = 0

    // EventSource = the browser's built-in SSE client: one open connection, one event per server message.
    const source = new EventSource(buildUrl('/vehicles', VEHICLE_PARAMS))
    source.addEventListener('reset', (e: MessageEvent) => {
      // the full list (sent first, and again whenever the server starts over)
      byId.clear()
      for (const raw of JSON.parse(e.data)) byId.set(raw.id, toVehicle(raw))
      dirty = true
      failures = 0
    })
    const upsert = (e: MessageEvent) => {
      // one vehicle appeared or moved
      const raw = JSON.parse(e.data)
      byId.set(raw.id, toVehicle(raw))
      dirty = true
    }
    source.addEventListener('add', upsert)
    source.addEventListener('update', upsert)
    source.addEventListener('remove', (e: MessageEvent) => {
      byId.delete(JSON.parse(e.data).id)
      dirty = true
    })
    // EventSource reconnects by itself; if it keeps failing, give up and poll instead.
    source.onerror = () => {
      if (++failures >= 3) {
        source.close()
        setStreamFailed(true)
      }
    }

    const flush = setInterval(() => {
      if (!dirty) return
      dirty = false
      setStreamed({ vehicles: [...byId.values()], at: new Date() })
    }, 1000)

    return () => {
      source.close()
      clearInterval(flush)
    }
  }, [mode, refreshToken])

  return mode === 'stream'
    ? { vehicles: streamed?.vehicles ?? [], lastUpdated: streamed?.at ?? null, error: null, mode }
    : { vehicles: polled.data ?? [], lastUpdated: polled.lastUpdated, error: polled.error, mode }
}
