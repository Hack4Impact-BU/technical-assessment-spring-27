import type { MapStop } from '../hooks/useRouteMapData'
import { useStopPredictions } from '../hooks/useStopPredictions'

type StopPredictionCardProps = {
  onRemove: (stopId: string) => void
  routeIds: readonly string[]
  stop: MapStop
}

export function StopPredictionCard({
  onRemove,
  routeIds,
  stop,
}: StopPredictionCardProps) {
  const predictions = useStopPredictions(stop.id, stop.name, routeIds)

  return (
    <article className="line-tinted-inner-card rounded-2xl border p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold">{stop.name}</h3>
          <p className="mt-0.5 text-xs text-ink/55">
            {stop.municipality ?? 'MBTA station'}
          </p>
        </div>
        <button
          aria-label={`Remove ${stop.name}`}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-lg leading-none text-ink/50 transition hover:bg-coconut/60 hover:text-ink"
          onClick={() => onRemove(stop.id)}
          type="button"
        >
          ×
        </button>
      </div>

      {predictions.status === 'loading' && (
        <p className="mt-4 rounded-xl bg-coconut/30 px-3 py-2 text-sm text-ink/60">
          Loading arrival predictions…
        </p>
      )}

      {predictions.status === 'error' && (
        <p
          className="mt-4 rounded-xl bg-line-red/5 px-3 py-2 text-sm text-line-red"
          role="alert"
        >
          {predictions.error}
        </p>
      )}

      {predictions.status === 'success' && (
        <div className="mt-4 space-y-3">
          {predictions.groups.length === 0 ? (
            <p className="rounded-xl bg-coconut/30 px-3 py-2 text-sm text-ink/60">
              No upcoming predictions are available for this stop.
            </p>
          ) : (
            predictions.groups.map((group) => (
              <section
                aria-label={`${group.routeName} toward ${group.destination}`}
                className="line-tinted-detail rounded-xl p-3"
                key={group.key}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <h4 className="text-sm font-semibold">
                    {group.terminalAtStop
                      ? `Last stop: ${stop.name}`
                      : `Toward ${group.destination}`}
                  </h4>
                  <span className="text-xs text-ink/55">{group.routeName}</span>
                </div>
                {group.terminalAtStop ? (
                  <p className="mt-2 rounded-lg bg-paper/70 px-3 py-2 text-xs leading-5 text-ink/65">
                    This is the last stop for this direction. Trains do not
                    continue past {stop.name}.
                  </p>
                ) : (
                  <ul className="mt-2 divide-y divide-ink/10">
                    {group.arrivals.slice(0, 3).map((arrival) => (
                      <li
                        className="flex items-center justify-between gap-3 py-2 text-sm first:pt-0 last:pb-0"
                        key={arrival.id}
                      >
                        <time
                          className="font-medium tabular-nums"
                          dateTime={new Date(arrival.timestamp).toISOString()}
                        >
                          {formatArrivalTime(arrival.timestamp)}
                        </time>
                        <span className="text-xs text-ink/60">
                          {formatMinutesAway(arrival.timestamp)}
                          {arrival.status ? ` · ${arrival.status}` : ''}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            ))
          )}
          {predictions.refreshError && (
            <p className="text-xs text-line-red" role="status">
              Refresh failed: {predictions.refreshError}
            </p>
          )}
          <p className="text-right text-[11px] text-ink/45">
            Refreshes automatically every 30 seconds
          </p>
        </div>
      )}
    </article>
  )
}

function formatArrivalTime(timestamp: number): string {
  return new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  }).format(timestamp)
}

function formatMinutesAway(timestamp: number): string {
  const minutes = Math.max(0, Math.ceil((timestamp - Date.now()) / 60_000))
  return minutes <= 1 ? 'Due' : `${minutes} min`
}
