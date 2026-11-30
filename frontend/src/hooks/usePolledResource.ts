// usePolledResource.ts — a reusable custom hook: "load this data, and optionally reload it every N ms".
// Used for vehicles (polling mode), alerts, routes, stations, and commute predictions.
// A custom hook is just a function starting with "use" that calls other hooks, so many
// components can share the same loading / error / refresh logic.

import { useEffect, useState } from 'react'

interface Options {
  intervalMs?: number | null // reload every N ms (null = load once)
  refreshToken?: number // change this number to force an immediate reload (the Refresh button)
  enabled?: boolean // false = don't load at all
}

export function usePolledResource<T>(
  loader: (signal: AbortSignal) => Promise<T>, // must be a stable function (module-level or useCallback)
  { intervalMs = null, refreshToken = 0, enabled = true }: Options = {},
) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)

  useEffect(() => {
    if (!enabled) return
    // AbortController cancels an in-flight request when the effect is cleaned up (unmount / re-run),
    // so a slow old response can never overwrite newer data.
    const controller = new AbortController()

    const load = () =>
      loader(controller.signal).then(
        (result) => {
          setData(result)
          setError(null)
          setLastUpdated(new Date())
        },
        (err: Error) => {
          if (!controller.signal.aborted) setError(err.message)
        },
      )

    load()
    const timer = intervalMs ? setInterval(load, intervalMs) : undefined
    return () => {
      controller.abort()
      clearInterval(timer)
    }
  }, [loader, intervalMs, refreshToken, enabled]) // re-run when any of these change

  return { data, error, lastUpdated, loading: enabled && lastUpdated === null && error === null }
}
