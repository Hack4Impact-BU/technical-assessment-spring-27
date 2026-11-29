import { MapContainer, TileLayer, ZoomControl } from 'react-leaflet'
import type { TransitLine } from '../data/transitLines'
import { LineSelect } from './LineSelect'

type MapPanelProps = {
  isActive: boolean
  onLineChange: (line: TransitLine) => void
  selectedLine: TransitLine
}

export function MapPanel({
  isActive,
  onLineChange,
  selectedLine,
}: MapPanelProps) {
  return (
    <section
      aria-labelledby="tab-map"
      className="surface-card mt-5 p-4 sm:p-6"
      hidden={!isActive}
      id="panel-map"
      role="tabpanel"
      tabIndex={0}
    >
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="section-eyebrow">Explore the network</p>
          <h3 className="mt-1 text-2xl font-semibold tracking-tight">
            Boston, on the map
          </h3>
          <p className="mt-1 text-sm text-ink/65">
            Vehicle positions will appear here when the MBTA feed is connected.
          </p>
        </div>
        <div className="w-full sm:max-w-xs">
          <LineSelect
            id="map-line-select"
            onChange={onLineChange}
            selectedLine={selectedLine}
          />
        </div>
      </div>

      <div
        aria-label="Interactive map preview of Boston"
        className="relative isolate mt-5 h-[390px] overflow-hidden rounded-2xl bg-[#e8e4de] sm:h-[500px]"
        role="region"
      >
        {isActive && (
          <MapContainer
            center={[42.355, -71.065]}
            className="h-full w-full"
            scrollWheelZoom={false}
            zoom={12}
            zoomControl={false}
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <ZoomControl position="bottomright" />
          </MapContainer>
        )}

        <div
          aria-live="polite"
          className="pointer-events-none absolute left-3 top-3 z-[1000] flex max-w-[calc(100%-24px)] items-center gap-3 rounded-xl border border-ink/10 bg-paper/95 px-3 py-2.5 shadow-lg backdrop-blur sm:left-4 sm:top-4"
        >
          <span
            aria-hidden="true"
            className="h-3 w-3 shrink-0 rounded-full"
            style={{ backgroundColor: selectedLine.color }}
          />
          <div>
            <p className="text-sm font-semibold">{selectedLine.name}</p>
            <p className="text-xs text-ink/60">No vehicle data yet</p>
          </div>
        </div>
      </div>
      <p className="mt-3 text-xs text-ink/55">
        Map tiles by OpenStreetMap contributors. Line and stop choices are
        previews until MBTA data is connected.
      </p>
    </section>
  )
}
