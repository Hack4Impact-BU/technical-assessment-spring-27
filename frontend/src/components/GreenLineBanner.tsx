// GreenLineBanner.tsx — answers Boston's eternal question: "Is the Green Line down?"
// Built from live alerts on routes Green-B/C/D/E plus a count of Green Line trains running.

import { useTransit } from '../context/transit'

const SEVERE_EFFECTS = ['SUSPENSION', 'SHUTTLE']
const ANNOYING_EFFECTS = ['DELAY', 'STATION_CLOSURE', 'DETOUR', 'SERVICE_CHANGE', 'CANCELLATION', 'TRACK_CHANGE']

export function GreenLineBanner() {
  const { alerts, vehicles, loading } = useTransit()

  const greenAlerts = alerts.filter((a) => a.routeIds.some((r) => r.startsWith('Green')))
  const severe = greenAlerts.filter((a) => SEVERE_EFFECTS.includes(a.effect))
  const annoying = greenAlerts.filter((a) => ANNOYING_EFFECTS.includes(a.effect))
  const trainsRunning = vehicles.filter((v) => v.routeId.startsWith('Green')).length

  // Which branches (B, C, D, E) have severe problems? "Green-D" → "D"
  const brokenBranches = [
    ...new Set(severe.flatMap((a) => a.routeIds.filter((r) => r.startsWith('Green-')).map((r) => r.slice(-1)))),
  ].sort()

  let state: 'down' | 'meh' | 'ok'
  let answer: string
  let detail: string
  if (severe.length > 0) {
    state = 'down'
    answer = 'Yes. Of course it is.'
    detail = brokenBranches.length
      ? `Shuttles or suspensions on the ${brokenBranches.join(', ')} branch${brokenBranches.length > 1 ? 'es' : ''}.`
      : 'Shuttles or suspensions are in effect.'
  } else if (annoying.length > 0) {
    state = 'meh'
    answer = 'Technically no…'
    detail = `…but it's having a day: ${annoying.length} delay${annoying.length > 1 ? 's' : ''}/closure${annoying.length > 1 ? 's' : ''} right now.`
  } else {
    state = 'ok'
    answer = 'Nope!'
    detail = 'No major issues. Screenshot this, it may never happen again.'
  }

  return (
    <section className={`green-banner green-${state}`} aria-live="polite">
      <span className="green-question">Is the Green Line down?</span>
      {loading && alerts.length === 0 ? (
        <span className="green-answer">Checking…</span>
      ) : (
        <>
          <span className="green-answer">{answer}</span>
          <span className="green-detail">
            {detail} <strong>{trainsRunning}</strong> Green Line trains rolling.
          </span>
        </>
      )}
    </section>
  )
}
