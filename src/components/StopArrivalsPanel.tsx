import { useState, type CSSProperties } from 'react'
import { greenBranches } from '../data/transitLines'
import type { TransitLine } from '../data/transitLines'
import type { MapStop } from '../hooks/useRouteMapData'
import { ServiceAlertsTab } from './ServiceAlertsTab'
import { StopPredictionCard } from './StopPredictionCard'

type StopArrivalsPanelProps = {
  onStopRemove: (stopId: string) => void
  selectedLine: TransitLine
  selectedStops: MapStop[]
}

export function StopArrivalsPanel({
  onStopRemove,
  selectedLine,
  selectedStops,
}: StopArrivalsPanelProps) {
  const [activeTab, setActiveTab] = useState<'schedule' | 'alerts'>('schedule')
  const routeIds =
    selectedLine.id === 'green'
      ? greenBranches.map((branch) => `Green-${branch}`)
      : selectedLine.routeIds

  return (
    <aside
      className="surface-card line-tinted-card transit-panel-height flex min-w-0 flex-col overflow-hidden p-5 sm:p-6 xl:h-full xl:min-h-0"
      style={{ '--line-card-color': selectedLine.cardColor } as CSSProperties}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="section-eyebrow">Saved Stops</p>
          <h2 className="mt-1 font-display text-2xl font-medium tracking-tight">
            Stops & arrivals
          </h2>
        </div>
        <span
          aria-label={`Selected line: ${selectedLine.name}`}
          className="mt-1 h-3 w-3 shrink-0 rounded-full"
          style={{ backgroundColor: selectedLine.color }}
        />
      </div>

      <div
        aria-label="Stop schedules and service alerts"
        className="mt-5 grid shrink-0 grid-cols-2 rounded-xl bg-coconut/40 p-1"
        role="tablist"
      >
        <button
          aria-controls="stop-schedule-panel"
          aria-selected={activeTab === 'schedule'}
          className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${
            activeTab === 'schedule'
              ? 'bg-paper text-ink shadow-sm'
              : 'text-ink/60 hover:text-ink'
          }`}
          id="stop-schedule-tab"
          onClick={() => setActiveTab('schedule')}
          role="tab"
          type="button"
        >
          Schedule
        </button>
        <button
          aria-controls="service-alerts-panel"
          aria-selected={activeTab === 'alerts'}
          className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${
            activeTab === 'alerts'
              ? 'bg-paper text-ink shadow-sm'
              : 'text-ink/60 hover:text-ink'
          }`}
          id="service-alerts-tab"
          onClick={() => setActiveTab('alerts')}
          role="tab"
          type="button"
        >
          Alerts
        </button>
      </div>

      <div
        aria-labelledby="stop-schedule-tab"
        className={
          activeTab === 'schedule'
            ? 'flex min-h-0 flex-1 flex-col'
            : 'hidden'
        }
        id="stop-schedule-panel"
        role="tabpanel"
        tabIndex={0}
      >
        {selectedStops.length === 0 ? (
          <div className="my-auto py-10 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-coconut/55 text-ink/65">
              <StopPinIcon />
            </div>
            <h3 className="text-base font-semibold">No stops pinned yet</h3>
            <p className="mx-auto mt-2 max-w-xs text-sm leading-6 text-ink/60">
              Click a station on the map to pin it here and see its upcoming
              arrivals.
            </p>
          </div>
        ) : (
          <div className="my-5 min-h-0 flex-1 space-y-3 overflow-y-auto">
            {selectedStops.map((stop) => (
              <StopPredictionCard
                key={stop.id}
                onRemove={onStopRemove}
                routeIds={routeIds}
                stop={stop}
              />
            ))}
          </div>
        )}
      </div>

      <div
        aria-labelledby="service-alerts-tab"
        className={activeTab === 'alerts' ? 'flex min-h-0 flex-1 flex-col' : 'hidden'}
        id="service-alerts-panel"
        role="tabpanel"
        tabIndex={0}
      >
        <ServiceAlertsTab routeIds={routeIds} />
      </div>

      {activeTab === 'schedule' && (
        <div className="shrink-0 rounded-2xl border border-dashed border-ink/15 bg-coconut/25 p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink/55">
            Multiple stops, one view
          </p>
          <p className="mt-1 text-xs leading-5 text-ink/60">
            Pinned stops refresh automatically so you can compare arrivals
            without leaving the map.
          </p>
        </div>
      )}
    </aside>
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
