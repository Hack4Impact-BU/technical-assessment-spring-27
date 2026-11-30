import { useServiceAlerts } from '../hooks/useServiceAlerts'

type ServiceAlertsTabProps = {
  routeIds: readonly string[]
}

export function ServiceAlertsTab({ routeIds }: ServiceAlertsTabProps) {
  const state = useServiceAlerts(routeIds)

  return (
    <div className="my-5 min-h-0 flex-1 space-y-3 overflow-y-auto">
      <p className="text-xs text-ink/55">
        Current alerts for this line · Refreshes every minute
      </p>

      {state.status === 'loading' && (
        <p className="rounded-xl bg-coconut/30 px-3 py-3 text-sm text-ink/60">
          Loading service alerts…
        </p>
      )}

      {state.status === 'error' && (
        <p
          className="rounded-xl bg-line-red/5 px-3 py-3 text-sm text-line-red"
          role="alert"
        >
          {state.error}
        </p>
      )}

      {state.status === 'success' &&
        (state.alerts.length === 0 ? (
          <div className="line-tinted-inner-card rounded-2xl border p-4 text-center">
            <p className="font-semibold">No current alerts</p>
            <p className="mt-1 text-sm text-ink/60">
              There are no active MBTA alerts for this line.
            </p>
          </div>
        ) : (
          state.alerts.map(({ id, attributes }) => (
            <article
              className="line-tinted-inner-card rounded-2xl border p-4"
              key={id}
            >
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-semibold">
                  {attributes.short_header ||
                    attributes.header ||
                    'Service alert'}
                </h3>
                <span className="shrink-0 rounded-full bg-coconut/70 px-2 py-1 text-[11px] font-semibold text-ink/65">
                  Severity {attributes.severity ?? '—'}
                </span>
              </div>
              {attributes.effect && (
                <p className="mt-2 text-xs font-medium uppercase tracking-wide text-line-red">
                  {attributes.effect.replaceAll('_', ' ')}
                </p>
              )}
              {attributes.description && (
                <p className="mt-2 whitespace-pre-line text-sm leading-5 text-ink/65">
                  {attributes.description}
                </p>
              )}
              {attributes.url && (
                <a
                  className="mt-3 inline-flex text-sm font-semibold text-line-blue underline-offset-2 hover:underline"
                  href={attributes.url}
                  rel="noreferrer"
                  target="_blank"
                >
                  More information
                </a>
              )}
            </article>
          ))
        ))}

      {state.status === 'success' && state.refreshError && (
        <p className="text-xs text-line-red" role="status">
          Refresh failed: {state.refreshError}
        </p>
      )}
    </div>
  )
}
