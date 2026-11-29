import { ArrivalPanel } from './ArrivalPanel'
import { ScheduleFilters } from './ScheduleFilters'
import type { TransitLine } from '../data/transitLines'

type SchedulePanelProps = {
  isActive: boolean
  onLineChange: (line: TransitLine) => void
  onStopChange: (stop: string) => void
  selectedLine: TransitLine
  selectedStop: string
}

export function SchedulePanel({
  isActive,
  onLineChange,
  onStopChange,
  selectedLine,
  selectedStop,
}: SchedulePanelProps) {
  return (
    <section
      aria-labelledby="tab-schedule"
      className="mt-5 grid gap-5 lg:grid-cols-[minmax(260px,340px)_1fr]"
      hidden={!isActive}
      id="panel-schedule"
      role="tabpanel"
      tabIndex={0}
    >
      <ScheduleFilters
        onLineChange={onLineChange}
        onStopChange={onStopChange}
        selectedLine={selectedLine}
        selectedStop={selectedStop}
      />
      <ArrivalPanel selectedLine={selectedLine} selectedStop={selectedStop} />
    </section>
  )
}
