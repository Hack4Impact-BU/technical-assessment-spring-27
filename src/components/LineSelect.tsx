import { ChevronIcon } from './Icons'
import { transitLines, type TransitLine } from '../data/transitLines'

type LineSelectProps = {
  id: string
  onChange: (line: TransitLine) => void
  selectedLine: TransitLine
}

export function LineSelect({
  id,
  onChange,
  selectedLine,
}: LineSelectProps) {
  function handleChange(lineId: string) {
    const line = transitLines.find((item) => item.id === lineId)

    if (line) {
      onChange(line)
    }
  }

  return (
    <label className="field-label" htmlFor={id}>
      <span className="mb-2 block">MBTA line</span>
      <span className="relative block">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-1/2 z-10 h-3 w-3 -translate-y-1/2 rounded-full"
          style={{ backgroundColor: selectedLine.color }}
        />
        <select
          className="select-control pl-9"
          id={id}
          onChange={(event) => handleChange(event.currentTarget.value)}
          value={selectedLine.id}
        >
          {transitLines.map((line) => (
            <option key={line.id} value={line.id}>
              {line.name}
            </option>
          ))}
        </select>
        <ChevronIcon />
      </span>
    </label>
  )
}
