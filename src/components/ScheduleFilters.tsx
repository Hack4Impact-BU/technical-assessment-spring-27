import { LineSelect } from './LineSelect'
import { StopSelect } from './StopSelect'
import type { TransitLine } from '../data/transitLines'

type ScheduleFiltersProps = {
  onLineChange: (line: TransitLine) => void
  onStopChange: (stop: string) => void
  selectedLine: TransitLine
  selectedStop: string
}

export function ScheduleFilters({
  onLineChange,
  onStopChange,
  selectedLine,
  selectedStop,
}: ScheduleFiltersProps) {
  return (
    <div className="surface-card p-5 sm:p-6">
      <p className="section-eyebrow">Plan a trip</p>
      <h3 className="mt-1 text-2xl font-semibold tracking-tight">
        Choose a line and stop
      </h3>
      <p className="mb-6 mt-2 text-sm leading-5 text-ink/65">
        Pick a route to see its station list. Arrival times will be added with
        the API connection.
      </p>

      <div className="space-y-4">
        <LineSelect
          id="schedule-line-select"
          onChange={onLineChange}
          selectedLine={selectedLine}
        />
        <StopSelect
          id="schedule-stop-select"
          onChange={onStopChange}
          selectedLine={selectedLine}
          selectedStop={selectedStop}
        />
      </div>

      <p className="mt-5 rounded-xl bg-coconut/45 px-3 py-2.5 text-xs leading-5 text-ink/65">
        Station choices are static previews for now; live stop data will come
        from MBTA.
      </p>
    </div>
  )
}
