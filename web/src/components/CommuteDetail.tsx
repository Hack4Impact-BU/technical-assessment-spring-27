import { useMemo } from 'react'
import {
  commuteToward,
  recommendDeparture,
  type Commute,
  type CommuteDeparture,
  type LeaveAdvice,
} from '../domain/commute'
import { chainConnections, legsOf, type CommuteLeg, type Connection } from '../domain/commuteLegs'
import { formatAgeLong } from '../domain/freshness'
import { routeLabel } from '../domain/lines'
import { minutesAway } from '../domain/predictions'
import {
  LATER_LEG_POLL_MS,
  useArrivalsAt,
  useCommuteDepartures,
  type CommuteDepartures,
} from '../hooks/useCommuteDepartures'
import { useNow } from '../hooks/useNow'

/** The walking time the advice uses, and where it came from. */
export interface WalkTime {
  minutes: number
  /** "location": estimated from where the rider is now; "setting": the minutes they typed. */
  source: 'location' | 'setting'
}

const clock = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York',
  hour: 'numeric',
  minute: '2-digit',
})

/**
 * The body of a commute card: when to leave, the next departures with where each time
 * comes from (LIVE prediction or SCHEDULED timetable), and the source and age of the data.
 * The card around it (CommuteCard) supplies the frame, the walking time and the actions.
 */
export function CommuteDetail({
  commute,
  walk,
  walkControl,
}: {
  commute: Commute
  walk: WalkTime
  /** Shown under the advice: the "use my location" control and its status. */
  walkControl?: React.ReactNode
}) {
  const now = useNow(1000)
  const legs = useMemo(() => legsOf(commute), [commute])
  const first = legs[0].commute
  const firstLeg = useCommuteDepartures(first, now)
  const { status, departures, updatedAt, stale, errorMessage } = firstLeg
  const scheduled = departures[0]?.source === 'scheduled'
  const toward = commuteToward(first)

  // Later legs (DEC-065): a fixed number of hook calls, null where the commute has no leg.
  const later = { pollMs: LATER_LEG_POLL_MS, count: 8 }
  const leg2 = legs[1]?.commute ?? null
  const leg3 = legs[2]?.commute ?? null
  const leg2Departures = useCommuteDepartures(leg2, now, later)
  const leg3Departures = useCommuteDepartures(leg3, now, later)
  const leg2Arrivals = useArrivalsAt(leg2 ? first : null, leg2?.stationId ?? null)
  const leg3Arrivals = useArrivalsAt(leg3 ? leg2 : null, leg3?.stationId ?? null)
  const laterLegs = [
    leg2 ? { leg: legs[1], departures: leg2Departures, arrivals: leg2Arrivals } : null,
    leg3 ? { leg: legs[2], departures: leg3Departures, arrivals: leg3Arrivals } : null,
  ].filter((l) => l !== null)

  // The train the advice points at, and the trains it connects to on each later leg.
  const rec =
    status === 'ok' && !stale
      ? recommendDeparture(departures, now, walk.minutes, first.bufferMin)
      : null
  const connections = chainConnections(
    rec?.departure ?? null,
    laterLegs.map((l) => ({
      departures: l.departures.departures,
      arrivals: l.arrivals.arrivals,
      changeMin: l.leg.changeMin,
    })),
  )
  const changes = laterLegs.length
  const stops = [first.stationName, ...legs.map((l) => l.commute.destinationName)].filter(
    (n): n is string => Boolean(n),
  )

  return (
    <div>
      <header className="px-4 pt-3 pr-12 pb-3">
        <p className="text-fg-muted text-xs font-semibold">
          <span aria-hidden="true">★ </span>My commute ·{' '}
          {changes === 0
            ? `${routeLabel(first.routeId)} · toward ${toward}`
            : `${changes === 1 ? '1 change' : `${changes} changes`}: ${legs
                .map((l) => routeLabel(l.commute.routeId))
                .join(' → ')}`}
        </p>
        <h2 className="mt-0.5 text-xl font-bold tracking-tight">{commute.name}</h2>
        <p className="text-fg-secondary text-sm">
          {stops.map((n, i) => (
            <span key={`${n}-${i}`}>
              {i > 0 && (
                <>
                  {' '}
                  <span aria-hidden="true">→</span>
                  <span className="sr-only">to</span>{' '}
                </>
              )}
              {n}
            </span>
          ))}
        </p>
      </header>

      {status === 'ok' && (
        <Advice
          rec={rec}
          now={now}
          commute={first}
          walk={walk}
          stale={stale}
          updatedAt={updatedAt}
        />
      )}
      {walkControl}

      {changes > 0 && <LegHeading index={1} leg={legs[0]} />}
      <LegDepartures
        leg={first}
        result={firstLeg}
        departures={departures}
        now={now}
        label={`Next trains from ${first.stationName} toward ${toward}`}
      />
      <SourceLine
        status={status}
        scheduled={scheduled}
        updatedAt={updatedAt}
        errorMessage={errorMessage}
        now={now}
      />

      {laterLegs.map((l, i) => (
        <LaterLeg
          key={l.leg.commute.id}
          index={i + 2}
          leg={l.leg}
          previous={legs[i].commute}
          result={l.departures}
          arrivalsFailed={l.arrivals.failed}
          connection={connections[i] ?? null}
          firstTrainChosen={rec !== null}
          now={now}
        />
      ))}
    </div>
  )
}

/** "1 · Red Line toward Ashmont/Braintree", then "Kendall/MIT to Park Street". */
function LegHeading({ index, leg }: { index: number; leg: CommuteLeg }) {
  const c = leg.commute
  return (
    <p className="border-border text-fg border-t px-4 pt-3 pb-1 text-[13px] font-semibold">
      <span className="text-fg-muted">{index} · </span>
      {routeLabel(c.routeId)} toward {commuteToward(c)}
      <span className="text-fg-muted block text-xs font-normal">
        {c.stationName}
        {c.destinationName ? ` to ${c.destinationName}` : ''}
      </span>
    </p>
  )
}

function LegDepartures({
  leg,
  result,
  departures,
  now,
  label,
}: {
  leg: Commute
  result: CommuteDepartures
  /** The departures to list (a later leg lists them from the connecting train on). */
  departures: readonly CommuteDeparture[]
  now: number
  label: string
}) {
  const { status, stale, errorMessage } = result
  return (
    <div className="border-border border-t">
      {status === 'loading' ? (
        <Message>Loading departures…</Message>
      ) : status === 'error' ? (
        <Message role="alert">
          Departures are unavailable right now. {errorMessage ?? ''} Your commute is still saved.
        </Message>
      ) : status === 'none' ? (
        <Message>
          No more trains are expected from {leg.stationName} in this direction right now.
        </Message>
      ) : (
        <ul aria-label={label}>
          {departures.map((d) => (
            <DepartureRow key={d.tripId} departure={d} now={now} stale={stale} />
          ))}
        </ul>
      )}
    </div>
  )
}

/** Where the times come from, once departures have loaded. */
function SourceLine({
  status,
  scheduled,
  updatedAt,
  errorMessage,
  now,
}: {
  status: CommuteDepartures['status']
  scheduled: boolean
  updatedAt: number | null
  errorMessage: string | null
  now: number
}) {
  if (status !== 'ok' && status !== 'none') return null
  return (
    <p className="text-fg-muted border-border bg-main border-t px-4 py-2.5 font-mono text-[11px]">
      {scheduled
        ? 'From the MBTA timetable: no live predictions right now'
        : 'From MBTA live predictions'}
      {updatedAt ? ` · updated ${formatAgeLong(updatedAt, now)}` : ''}
      {errorMessage && status === 'ok' && (
        <span className="text-warn block font-sans font-semibold">
          Latest refresh failed: {errorMessage}
        </span>
      )}
    </p>
  )
}

/**
 * A leg after a change (DEC-065): where the change is and how long it takes, whether the
 * train the advice points at makes a connection, and the trains from the one the rider
 * can make.
 */
function LaterLeg({
  index,
  leg,
  previous,
  result,
  arrivalsFailed,
  connection,
  firstTrainChosen,
  now,
}: {
  index: number
  leg: CommuteLeg
  previous: Commute
  result: CommuteDepartures
  arrivalsFailed: boolean
  connection: Connection | null
  firstTrainChosen: boolean
  now: number
}) {
  const c = leg.commute
  const route = routeLabel(c.routeId)
  const next = connection?.next ?? null
  // From the train the rider can make, when the connection is known; otherwise the next ones.
  const shown = (next ? result.departures.filter((d) => d.at >= next.at) : result.departures).slice(
    0,
    3,
  )

  let text: React.ReactNode
  if (connection?.arrivesAt && next) {
    text = (
      <>
        Your {routeLabel(previous.routeId)} train reaches {c.stationName} at about{' '}
        {clock.format(connection.arrivesAt)}. You can make the{' '}
        <b className="text-fg">{clock.format(next.at)}</b> train,{' '}
        {connection.spareMin === 0
          ? 'with no time to spare'
          : `with ${connection.spareMin} min to spare`}
        .
      </>
    )
  } else if (connection?.arrivesAt) {
    text = `Your train reaches ${c.stationName} at about ${clock.format(
      connection.arrivesAt,
    )}; no ${route} train after that is listed yet.`
  } else if (!firstTrainChosen || connection === null) {
    text = 'The connection is worked out once a train is chosen above.'
  } else {
    text = arrivalsFailed
      ? `Can’t tell when your train reaches ${c.stationName} right now, so the connection isn’t worked out.`
      : `No live arrival time at ${c.stationName} for your train, so the connection isn’t worked out.`
  }

  return (
    <section aria-label={`Change ${index - 1}: ${route} from ${c.stationName}`}>
      <p className="bg-main border-border text-fg-secondary border-t px-4 py-2 text-xs font-semibold">
        <span aria-hidden="true">⇣ </span>Change at {c.stationName} · {leg.changeMin} min to change
      </p>
      <LegHeading index={index} leg={leg} />
      <p className="text-fg-muted px-4 pb-2 text-xs">{text}</p>
      <LegDepartures
        leg={c}
        result={result}
        departures={shown}
        now={now}
        label={`Trains from ${c.stationName} toward ${commuteToward(c)}`}
      />
    </section>
  )
}

function Advice({
  rec,
  now,
  commute,
  walk,
  stale,
  updatedAt,
}: {
  rec: ReturnType<typeof recommendDeparture>
  now: number
  commute: Commute
  walk: WalkTime
  stale: boolean
  updatedAt: number | null
}) {
  // Advice built on old data could make someone miss a train, so stale data gets none.
  if (stale) {
    return (
      <div className="bg-chip text-warn px-4 py-3 text-sm font-semibold">
        Times may be out of date
        {updatedAt ? ` (updated ${formatAgeLong(updatedAt, now)})` : ''}. No leave-time advice until
        fresh data arrives.
      </div>
    )
  }

  const budget = `${walk.minutes} min walk${
    walk.source === 'location' ? ' from where you are' : ''
  } + ${commute.bufferMin} min buffer`
  if (!rec) {
    return (
      <div className="bg-chip px-4 py-3">
        <p className="text-danger text-lg font-bold">You may miss these trains</p>
        <p className="text-fg-muted text-xs">
          With {budget}, none of the listed trains is reachable.
        </p>
      </div>
    )
  }

  const source = rec.departure.source === 'scheduled' ? ' Based on the timetable.' : ''
  return (
    <div className="bg-chip px-4 py-3">
      {rec.missed > 0 && (
        <p className="text-warn text-xs font-semibold">
          {rec.missed === 1
            ? 'You may miss the next train. Aim for this one:'
            : `You may miss the next ${rec.missed} trains. Aim for this one:`}
        </p>
      )}
      <p className="text-accent text-2xl leading-tight font-bold">{adviceText(rec.advice)}</p>
      <p className="text-fg-muted text-xs">
        For the {clock.format(rec.departure.at)} train ({budget}).{source}
      </p>
    </div>
  )
}

function adviceText(advice: LeaveAdvice): string {
  if (advice.kind === 'leave-now') return 'Leave now'
  if (advice.kind === 'leave-in') return `Leave in ${advice.minutes} min`
  return 'You may miss this one'
}

function DepartureRow({
  departure,
  now,
  stale,
}: {
  departure: CommuteDeparture
  now: number
  stale: boolean
}) {
  const live = departure.source === 'live'
  const away = minutesAway(departure.at, now)
  const time = clock.format(departure.at)
  const destination = `${departure.branch ? `${departure.branch} · ` : ''}${departure.headsign}`

  return (
    <li className="border-border grid grid-cols-[1fr_auto] items-center gap-3 border-t px-4 py-2.5 first:border-t-0">
      {/* Screen readers get one clear sentence; the visual pieces below are hidden from them. */}
      <span className="sr-only">
        {destination}: {live ? 'live prediction' : 'scheduled time'}, {time}
        {stale
          ? ', may be out of date'
          : away.unit
            ? `, in ${away.value} minutes`
            : ', leaving now'}
        .
      </span>
      <div aria-hidden="true" className="min-w-0">
        <p className="truncate text-[13.5px] font-semibold">
          <span aria-hidden="true" className="text-fg-muted font-normal">
            →{' '}
          </span>
          {destination}
        </p>
        <p className="mt-0.5 flex items-center gap-2 text-xs">
          <span
            className={`rounded px-1.5 py-px font-mono text-[10px] font-semibold tracking-wide ${
              live ? 'bg-chrome text-chrome-fg' : 'border-control text-fg-secondary border'
            }`}
          >
            {live ? 'LIVE' : 'SCHEDULED'}
          </span>
          <span className="text-fg-muted font-mono">{time}</span>
        </p>
      </div>
      {/* Stale live times stop counting down: a ticking number would look live when it isn't. */}
      <p aria-hidden="true" className="text-accent text-right leading-none font-bold">
        {stale ? (
          <span className="text-fg-muted text-sm">{time}</span>
        ) : (
          <>
            <span className="text-xl">{away.value}</span>
            {away.unit && <span className="ml-0.5 text-xs font-semibold">{away.unit}</span>}
          </>
        )}
      </p>
    </li>
  )
}

function Message({ children, role }: { children: React.ReactNode; role?: 'alert' }) {
  return (
    <p role={role} className="text-fg-muted px-4 py-4 text-sm">
      {children}
    </p>
  )
}
