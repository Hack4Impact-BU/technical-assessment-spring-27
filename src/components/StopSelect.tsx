import { ChevronIcon } from './Icons'
import type { TransitLine } from '../data/transitLines'

type StopSelectProps = {
  id: string
  onChange: (stop: string) => void
  selectedLine: TransitLine
  selectedStop: string
}

export function StopSelect({
  id,
  onChange,
  selectedLine,
  selectedStop,
}: StopSelectProps) {
  return (
    <label className="field-label" htmlFor={id}>
      <span className="mb-2 block">Stop or station</span>
      <span className="relative block">
        <select
          className="select-control pl-3"
          id={id}
          onChange={(event) => onChange(event.currentTarget.value)}
          value={selectedStop}
        >
          <option value="">Select a stop</option>
          {selectedLine.previewStops.map((stop) => (
            <option key={stop} value={stop}>
              {stop}
            </option>
          ))}
        </select>
        <ChevronIcon />
      </span>
    </label>
  )
}
