// useVehicles.ts — keeps an up-to-date list of every vehicle's position.
//
// Three modes:
//   "stream"  → Server-Sent Events: the MBTA *pushes* changes to us the moment they happen.
//               (Requires an API key; the MBTA rejects streams without one.)
//   "polling" → no key (or the stream broke): we ask for the full list every 15 seconds.
//   "paused"  → the user turned Live off: load once, then only when they hit Refresh.

import { useEffect, useState } from 'react'
import { HAS_API_KEY, VEHICLE_PARAMS, buildUrl, fetchVehicles, toVehicle } from '../api/mbta'
import type { Vehicle } from '../api/types'

export type FeedMode = 'stream' | 'polling' | 'paused'

const POLL_INTERVAL_MS = 15_000
const STREAM_FLUSH_MS = 1_000 // how often we copy streamed changes into React state

export function useVehicles(live: boolean, refreshToken: number) {
  const [vehicles, setVehicles] = useState<Vehicle[]>([])
  const [error, setError] = useState<string | null>(null)
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)
  const [streamFailed, setStreamFailed] = useState(false)

  // Derived value: computed from state each render, so it can never be "out of sync".
  const mode: FeedMode = !live ? 'paused' : HAS_API_KEY && !streamFailed ? 'stream' : 'polling'

  // ----- Polling + paused: plain fetch -----
  useEffect(() => {
    if (mode === 'stream') return
    const controller = new AbortController()

    async function load() {
      try {
        setVehicles(await fetchVehicles(controller.signal))
        setLastUpdated(new Date())
        setError(null)
      } catch (err) {
        if (!controller.signal.aborted) setError((err as Error).message)
      }
    }

    load()
    const timer = mode === 'polling' ? setInterval(load, POLL_INTERVAL_MS) : undefined
    return () => {
      controller.abort()
      clearInterval(timer)
    }
  }, [mode, refreshToken])

  // ----- Streaming: Server-Sent Events -----
  useEffect(() => {
    if (mode !== 'stream') return

    // We keep the latest version of each vehicle in a Map (fast lookups by id).
    // Updates can arrive many times per second, so instead of re-rendering on every
    // single event we mark the map "dirty" and copy it into state once per second.
    const byId = new Map<string, Vehicle>()
    let dirty = false
    let failures = 0

    // EventSource is the browser's built-in SSE client. It keeps one HTTP connection
    // open and fires an event every time the server sends a message.
    const source = new EventSource(buildUrl('/vehicles', VEHICLE_PARAMS))

    // "reset" = the full list (sent first, and again if the server wants to start over)
    source.addEventListener('reset', (event: MessageEvent) => {
      byId.clear()
      for (const raw of JSON.parse(event.data)) byId.set(raw.id, toVehicle(raw))
      dirty = true
      failures = 0
    })

    // "add" / "update" = one vehicle appeared or moved
    const upsert = (event: MessageEvent) => {
      const raw = JSON.parse(event.data)
      byId.set(raw.id, toVehicle(raw))
      dirty = true
    }
    source.addEventListener('add', upsert)
    source.addEventListener('update', upsert)

    // "remove" = a vehicle left service
    source.addEventListener('remove', (event: MessageEvent) => {
      byId.delete(JSON.parse(event.data).id)
      dirty = true
    })

    // EventSource auto-reconnects on errors. If it keeps failing, fall back to polling.
    source.onerror = () => {
      failures += 1
      if (failures >= 3) {
        source.close()
        setStreamFailed(true)
      }
    }

    const flushTimer = setInterval(() => {
      if (!dirty) return
      dirty = false
      setVehicles([...byId.values()])
      setLastUpdated(new Date())
      setError(null)
    }, STREAM_FLUSH_MS)

    return () => {
      source.close()
      clearInterval(flushTimer)
    }
  }, [mode, refreshToken])

  return { vehicles, error, lastUpdated, mode }
}
