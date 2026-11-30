// GreenLineBanner.tsx — answers Boston's eternal question: "Is the Green Line down?"
// Built from live alerts on routes Green-B/C/D/E, plus a count of Green Line trains running.

import { useTransit } from '../context/transit'

export function GreenLineBanner() {
  const { alerts, vehicles, loading } = useTransit()

  const greenAlerts = alerts.filter((a) => a.routeIds.some((r) => r.startsWith('Green')))
  const severe = greenAlerts.filter((a) => a.effect === 'SUSPENSION' || a.effect === 'SHUTTLE')
  const trains = vehicles.filter((v) => v.routeId.startsWith('Green')).length
  // Which branches have severe problems? "Green-D" → "D"
  const branches = [...new Set(severe.flatMap((a) => a.routeIds).filter((r) => r.startsWith('Green-')))]
    .map((r) => r.slice(-1))
    .sort()
    .join(', ')

  // [css state, answer, detail]: pick the first case that applies.
  const [state, answer, detail] = severe.length
    ? ['down', 'Yes. Of course it is.', `Shuttles or suspensions${branches ? ` on the ${branches} branch` : ''}.`]
    : greenAlerts.length
      ? ['meh', 'Technically no…', `…but it has ${greenAlerts.length} active alert${greenAlerts.length > 1 ? 's' : ''}.`]
      : ['ok', 'Nope!', 'No alerts at all. Screenshot this, it may never happen again.']

  return (
    <section className={`green-banner green-${state}`} aria-live="polite">
      <span className="green-question">Is the Green Line down?</span>
      {loading && alerts.length === 0 ? (
        <span className="green-answer">Checking…</span>
      ) : (
        <>
          <span className="green-answer">{answer}</span>
          <span className="green-detail">
            {detail} <strong>{trains}</strong> train{trains === 1 ? '' : 's'} rolling.
          </span>
        </>
      )}
    </section>
  )
}
