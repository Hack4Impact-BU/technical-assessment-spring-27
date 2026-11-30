import { useEffect, useState } from 'react'
import { fetchAllMbtaRecords } from '../services/mbta'

export type ServiceAlert = {
  id: string
  attributes: {
    cause: string | null
    description: string | null
    effect: string | null
    header: string | null
    severity: number | null
    short_header: string | null
    updated_at: string | null
    url: string | null
  }
}

export type ServiceAlertsState =
  | { status: 'loading' }
  | { status: 'error'; error: string }
  | {
      status: 'success'
      alerts: ServiceAlert[]
      refreshError?: string
    }

const REFRESH_INTERVAL_MS = 60_000

export function useServiceAlerts(
  routeIds: readonly string[],
): ServiceAlertsState {
  const routeFilter = routeIds.join(',')
  const [result, setResult] = useState<{
    routeFilter: string
    state: ServiceAlertsState
  } | null>(null)

  useEffect(() => {
    if (!routeFilter) {
      return
    }

    const controller = new AbortController()
    let active = true
    let refreshTimeout: ReturnType<typeof setTimeout>

    async function loadAlerts() {
      setResult((current) =>
        current?.routeFilter === routeFilter &&
        current.state.status === 'success'
          ? current
          : { routeFilter, state: { status: 'loading' } },
      )

      const currentMinute = new Date()
      currentMinute.setSeconds(0, 0)

      try {
        const alerts = await fetchAllMbtaRecords<ServiceAlert['attributes']>(
          'alerts',
          {
            'filter[datetime]': currentMinute.toISOString(),
            'filter[route]': routeFilter,
          },
          controller.signal,
        )

        if (!active) {
          return
        }

        setResult({
          routeFilter,
          state: {
            status: 'success',
            alerts: alerts
              .map(({ id, attributes }) => ({ id, attributes }))
              .sort(
                (left, right) =>
                  (right.attributes.severity ?? 0) -
                  (left.attributes.severity ?? 0),
              ),
          },
        })
      } catch (error) {
        if (!active || controller.signal.aborted) {
          return
        }

        const message =
          error instanceof Error
            ? error.message
            : 'Unable to load MBTA service alerts.'
        setResult((current) =>
          current?.routeFilter === routeFilter &&
          current.state.status === 'success'
            ? {
                ...current,
                state: { ...current.state, refreshError: message },
              }
            : { routeFilter, state: { status: 'error', error: message } },
        )
      } finally {
        if (active) {
          refreshTimeout = setTimeout(loadAlerts, REFRESH_INTERVAL_MS)
        }
      }
    }

    void loadAlerts()

    return () => {
      active = false
      controller.abort()
      clearTimeout(refreshTimeout)
    }
  }, [routeFilter])

  if (!routeFilter) {
    return { status: 'success', alerts: [] }
  }

  return result?.routeFilter === routeFilter
    ? result.state
    : { status: 'loading' }
}
