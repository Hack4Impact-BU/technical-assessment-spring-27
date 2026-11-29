import { ClockIcon } from './Icons'
import type { TransitLine } from '../data/transitLines'

type ArrivalPanelProps = {
  selectedLine: TransitLine
  selectedStop: string
}

export function ArrivalPanel({
  selectedLine,
  selectedStop,
}: ArrivalPanelProps) {
  return (
    <div className="surface-card flex min-h-[360px] flex-col p-5 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-ink/10 pb-5">
        <div>
          <p className="section-eyebrow">Next arrivals</p>
          <h3 className="mt-1 text-xl font-semibold tracking-tight">
            {selectedStop || 'Your stop'}
          </h3>
        </div>
        <span
          className="rounded-full px-3 py-1.5 text-xs font-semibold text-white"
          style={{ backgroundColor: selectedLine.color }}
        >
          {selectedLine.name}
        </span>
      </div>

      <div
        aria-live="polite"
        className="flex flex-1 flex-col items-center justify-center py-10 text-center"
      >
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-coconut/50 text-ink/65">
          <ClockIcon />
        </div>
        <h4 className="text-base font-semibold">
          {selectedStop
            ? 'Arrival times are coming soon'
            : 'Choose a stop to begin'}
        </h4>
        <p className="mt-2 max-w-sm text-sm leading-6 text-ink/60">
          {selectedStop
            ? `We’ll show live predictions for ${selectedStop} when the MBTA data connection is ready.`
            : 'Select a line and station to see where schedule information will appear.'}
        </p>
      </div>

      <div className="flex items-center gap-2 border-t border-ink/10 pt-4 text-xs text-ink/55">
        <span aria-hidden="true" className="h-2 w-2 rounded-full bg-amber-500" />
        Waiting for live MBTA data
      </div>
    </div>
  )
}
