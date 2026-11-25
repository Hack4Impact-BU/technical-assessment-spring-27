// usePolledResource.ts — a reusable custom hook: "load this data, and optionally reload it every N ms".
// Used for alerts, routes, stations, and commute predictions.
//
// A custom hook is just a function starting with "use" that calls other hooks.
// It lets many components share the same loading/error/refresh logic.

import { useEffect, useState } from 'react'

interface Options {
  intervalMs?: number | null // reload every N ms (null = load once)
  refreshToken?: number // bump this number to force an immediate reload
  enabled?: boolean // false = don't load at all
}

export function usePolledResource<T>(
  loader: (signal: AbortSignal) => Promise<T>, // must be a stable function (defined outside the component or via useCallback)
  { intervalMs = null, refreshToken = 0, enabled = true }: Options = {},
) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(enabled)
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)

  useEffect(() => {
    if (!enabled) return

    // AbortController lets us cancel an in-flight request (e.g. when the component unmounts),
    // so we never call setData on a component that's gone.
    const controller = new AbortController()

    async function load() {
      setLoading(true)
      try {
        const result = await loader(controller.signal)
        setData(result)
        setError(null)
        setLastUpdated(new Date())
      } catch (err) {
        if (!controller.signal.aborted) setError((err as Error).message)
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    load()
    const timer = intervalMs ? setInterval(load, intervalMs) : undefined

    // Cleanup runs before the effect re-runs and when the component unmounts.
    return () => {
      controller.abort()
      clearInterval(timer)
    }
    // Re-run whenever any of these change (refreshToken changing = manual refresh).
  }, [loader, intervalMs, refreshToken, enabled])

  return { data, error, loading, lastUpdated }
}
