import { useEffect, useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useStopPredictions } from '../hooks/useStopPredictions'
import type { MapStop } from '../hooks/useRouteMapData'
import {
  buildTimelineData,
  getDirectionSummaries,
} from '../services/arrivalTimeline'

type ArrivalTimelineChartProps = {
  color: string
  routeIds: readonly string[]
  stops: MapStop[]
}

export function ArrivalTimelineChart({
  color,
  routeIds,
  stops,
}: ArrivalTimelineChartProps) {
  const [selectedStopId, setSelectedStopId] = useState('')
  const selectedStop =
    stops.find((stop) => stop.id === selectedStopId) ?? stops[0]
  const isAllGreenBranches =
    routeIds.length > 1 && routeIds.every((routeId) => routeId.startsWith('Green-'))

  if (routeIds.length === 0) {
    return (
      <div className="my-auto py-10 text-center">
        <h3 className="text-base font-semibold">Select a route branch</h3>
        <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-ink/60">
          Choose at least one Green Line branch to load its arrival predictions.
        </p>
      </div>
    )
  }

  if (!selectedStop) {
    return (
      <div className="my-auto text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-white/45 text-ink/60">
          <StopPinIcon />
        </div>
        <h3 className="text-base font-semibold">Pin a stop to see its timeline</h3>
        <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-ink/60">
          Choose a station on the map, then arrivals for that stop will appear
          here in 10-minute intervals.
        </p>
      </div>
    )
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="section-eyebrow">Next hour</p>
          <h3 className="mt-1 text-xl font-semibold tracking-tight">
            Arrival timeline
          </h3>
          <p className="mt-1 text-sm text-ink/60">
            {isAllGreenBranches ? 'All Green Line branches · ' : ''}
            Predicted arrivals grouped into 10-minute windows. Shows more arrivals than schedule card.
          </p>
        </div>
        <label className="block w-full sm:max-w-[260px]">
          <span className="field-label mb-1.5">Pinned stop</span>
          <select
            className="select-control rounded-xl border-white/60 bg-white/55 px-3 py-2.5 backdrop-blur-md"
            onChange={(event) => setSelectedStopId(event.target.value)}
            value={selectedStop.id}
          >
            {stops.map((stop) => (
              <option key={stop.id} value={stop.id}>
                {stop.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <SelectedStopTimeline
        color={color}
        key={selectedStop.id}
        routeIds={routeIds}
        stop={selectedStop}
      />
    </div>
  )
}

type SelectedStopTimelineProps = {
  color: string
  routeIds: readonly string[]
  stop: MapStop
}

function SelectedStopTimeline({
  color,
  routeIds,
  stop,
}: SelectedStopTimelineProps) {
  const predictions = useStopPredictions(stop.id, stop.name, routeIds)
  const [currentTime, setCurrentTime] = useState<number | null>(null)

  useEffect(() => {
    const updateCurrentTime = () => setCurrentTime(Date.now())
    updateCurrentTime()
    const interval = window.setInterval(updateCurrentTime, 30_000)

    return () => window.clearInterval(interval)
  }, [])

  if (predictions.status === 'loading') {
    return (
      <p className="my-auto py-12 text-center text-sm text-ink/60" role="status">
        Loading arrivals for {stop.name}…
      </p>
    )
  }

  if (predictions.status === 'error') {
    return (
      <p className="my-auto rounded-xl border border-line-red/20 bg-line-red/5 p-4 text-sm text-line-red" role="alert">
        {predictions.error}
      </p>
    )
  }

  if (currentTime === null) {
    return (
      <p className="my-auto py-12 text-center text-sm text-ink/60" role="status">
        Preparing the timeline…
      </p>
    )
  }

  const data = buildTimelineData(predictions.groups, currentTime)
  const arrivalCount = data.reduce((total, point) => total + point.count, 0)
  const directions = getDirectionSummaries(predictions.groups, currentTime)

  return (
    <div className="mt-4 flex min-h-0 flex-1 flex-col">
      {arrivalCount === 0 ? (
        <div className="my-auto py-10 text-center">
          <p className="font-semibold">No rideable arrivals in the next hour</p>
          <p className="mt-2 text-sm text-ink/60">
            There are no upcoming predictions for {stop.name} right now.
          </p>
        </div>
      ) : (
        <>
          <div className="min-h-[250px] w-full flex-1" role="img" aria-label={`Bar chart of ${arrivalCount} arrivals at ${stop.name} during the next hour`}>
            <ResponsiveContainer height="100%" minHeight={250} minWidth={0} width="100%">
              <BarChart
                data={data}
                margin={{ top: 12, right: 12, bottom: 4, left: -20 }}
              >
                <CartesianGrid
                  stroke="rgba(41, 35, 31, 0.1)"
                  strokeDasharray="3 5"
                  vertical={false}
                />
                <XAxis
                  axisLine={false}
                  dataKey="interval"
                  tick={{ fill: 'rgba(41, 35, 31, 0.65)', fontSize: 11 }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  axisLine={false}
                  tick={{ fill: 'rgba(41, 35, 31, 0.55)', fontSize: 11 }}
                  tickLine={false}
                  width={38}
                />
                <Tooltip
                  contentStyle={{
                    background: 'rgba(255, 250, 245, 0.94)',
                    backdropFilter: 'blur(14px)',
                    border: '1px solid rgba(255, 255, 255, 0.75)',
                    borderRadius: '14px',
                    boxShadow: '0 8px 24px rgba(41, 35, 31, 0.12)',
                  }}
                  formatter={(value) => [value ?? 0, 'Predicted arrivals']}
                  labelFormatter={(label) => `In ${label}`}
                />
                <Bar
                  dataKey="count"
                  fill={color}
                  maxBarSize={42}
                  radius={[8, 8, 2, 2]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div
            aria-label="Arrival directions"
            className="mt-2 grid max-h-32 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2"
          >
            {directions.map((direction) => (
              <div
                className="flex min-w-0 items-start gap-2 rounded-2xl border border-white/65 bg-white/50 px-3 py-2.5 text-xs text-ink/75 shadow-sm backdrop-blur-md"
                key={direction.label}
              >
                <span
                  aria-hidden="true"
                  className="mt-1 h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: color }}
                />
                <span className="min-w-0 flex-1 break-words leading-5">
                  {direction.label}
                </span>
                <span className="shrink-0 rounded-full bg-white/75 px-2 py-0.5 font-semibold tabular-nums">
                  {direction.count}
                </span>
              </div>
            ))}
          </div>
        </>
      )}
      {predictions.refreshError && (
        <p className="mt-3 text-xs text-line-red" role="status">
          Arrival refresh failed: {predictions.refreshError}
        </p>
      )}
      <p className="mt-3 text-right text-[11px] text-ink/45">
        Updates every 30 seconds · terminal stops excluded
      </p>
    </div>
  )
}

function StopPinIcon() {
  return (
    <svg
      aria-hidden="true"
      className="h-6 w-6"
      fill="none"
      viewBox="0 0 24 24"
    >
      <path
        d="M19 10.2c0 5.2-7 11-7 11s-7-5.8-7-11a7 7 0 1 1 14 0Z"
        stroke="currentColor"
        strokeLinejoin="round"
        strokeWidth="1.6"
      />
      <circle cx="12" cy="10" r="2.2" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  )
}
