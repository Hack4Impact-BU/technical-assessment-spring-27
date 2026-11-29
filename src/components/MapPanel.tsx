import { useMemo, useState, type CSSProperties } from 'react'
import { MapContainer, TileLayer, ZoomControl } from 'react-leaflet'
import {
  greenBranches,
  type GreenBranch,
  type TransitLine,
} from '../data/transitLines'
import type { MapStop } from '../hooks/useRouteMapData'
import { useRouteMapData } from '../hooks/useRouteMapData'
import { useVehicles } from '../hooks/useVehicles'
import { GreenBranchFilter } from './GreenBranchFilter'
import { LineSelect } from './LineSelect'
import { RouteMapLayers } from './RouteMapLayers'
import { VehicleMapLayer } from './VehicleMapLayer'

type MapPanelProps = {
  onLineChange: (line: TransitLine) => void
  onStopSelect: (stop: MapStop) => void
  selectedLine: TransitLine
}

export function MapPanel({
  onLineChange,
  onStopSelect,
  selectedLine,
}: MapPanelProps) {
  const [selectedBranches, setSelectedBranches] = useState<GreenBranch[]>([
    ...greenBranches,
  ])
  const routeIds = useMemo(
    () =>
      selectedLine.id === 'green'
        ? selectedBranches.map((branch) => `Green-${branch}`)
        : selectedLine.routeIds,
    [selectedBranches, selectedLine.id, selectedLine.routeIds],
  )
  const mapData = useRouteMapData(routeIds)
  const vehicles = useVehicles(routeIds)

  function toggleBranch(branch: GreenBranch) {
    setSelectedBranches((currentBranches) =>
      currentBranches.includes(branch)
        ? currentBranches.filter((currentBranch) => currentBranch !== branch)
        : [...currentBranches, branch],
    )
  }

  return (
    <section
      aria-label="MBTA route map"
      className="surface-card line-tinted-card flex min-w-0 flex-col overflow-hidden p-3 sm:p-5 xl:h-full xl:min-h-0"
      style={{ '--line-card-color': selectedLine.cardColor } as CSSProperties}
    >
      <div className="flex flex-col gap-4 border-b border-ink/10 px-2 pb-4 sm:flex-row sm:items-end sm:justify-between sm:px-1">
        <div>
          <p className="section-eyebrow">Route map</p>
          <h2 className="mt-1 font-display text-2xl font-medium tracking-tight">
            {selectedLine.name}
          </h2>
          <p className="mt-1 text-sm text-ink/65">
            Choose a line to focus the map.
          </p>
        </div>
        <div className="w-full sm:max-w-xs">
          <LineSelect
            id="route-line-select"
            onChange={onLineChange}
            selectedLine={selectedLine}
          />
        </div>
      </div>

      {selectedLine.id === 'green' && (
        <GreenBranchFilter
          onToggle={toggleBranch}
          selectedBranches={selectedBranches}
        />
      )}

      <div
        aria-label="Interactive geographic map of Greater Boston"
        className="relative isolate mt-4 h-[420px] shrink-0 overflow-hidden rounded-2xl bg-[#e8e4de] sm:h-[560px] xl:h-auto xl:min-h-[360px] xl:flex-1"
        role="region"
      >
        <MapContainer
          center={[42.355, -71.065]}
          className="map-tiles-muted h-full w-full"
          scrollWheelZoom={false}
          zoom={12}
          zoomControl={false}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          {mapData.status === 'success' && routeIds.length > 0 && (
            <RouteMapLayers
              color={selectedLine.color}
              onStopSelect={onStopSelect}
              shapes={mapData.shapes}
              stops={mapData.stops}
            />
          )}
          {vehicles.status === 'success' && (
            <VehicleMapLayer
              color={selectedLine.color}
              vehicles={vehicles.vehicles}
            />
          )}
          <ZoomControl position="bottomright" />
        </MapContainer>

        <div
          className="pointer-events-none absolute left-3 top-3 z-[1000] max-w-[calc(100%-24px)] rounded-xl border border-ink/10 bg-paper/95 px-3 py-2.5 shadow-lg backdrop-blur sm:left-4 sm:top-4"
        >
          <div className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: selectedLine.color }}
            />
            <p className="text-sm font-semibold">{selectedLine.name}</p>
          </div>
          <p className="mt-1 text-xs text-ink/60">
            {routeIds.length === 0
              ? 'Select a branch to show its route and stations.'
              : mapData.status === 'loading'
                ? 'Loading route and station data…'
                : mapData.status === 'error'
                  ? 'Route data is currently unavailable.'
                  : `${mapData.shapes.length} route patterns · ${mapData.stops.length} stations`}
          </p>
          <p className="mt-1 text-xs text-ink/60" role="status">
            {routeIds.length === 0
              ? 'Select a branch to view its vehicles.'
              : vehicles.status === 'loading'
                ? 'Checking for live vehicles…'
                : vehicles.status === 'error'
                  ? 'Live vehicle locations are unavailable.'
                  : vehicles.vehicles.length === 0
                    ? 'No live vehicles currently reported for this line.'
                    : `${vehicles.vehicles.length} live vehicles · refreshes every 15 seconds`}
          </p>
        </div>
      </div>

      {mapData.status === 'error' && (
        <p
          className="mt-3 rounded-xl border border-line-red/20 bg-line-red/5 px-3 py-2 text-sm text-line-red"
          role="alert"
        >
          {mapData.error}
        </p>
      )}

      {vehicles.status === 'error' && (
        <p
          className="mt-3 rounded-xl border border-line-red/20 bg-line-red/5 px-3 py-2 text-sm text-line-red"
          role="alert"
        >
          {vehicles.error}
        </p>
      )}
      {vehicles.status === 'success' && vehicles.nextStopError && (
        <p
          className="mt-3 rounded-xl border border-line-orange/20 bg-line-orange/5 px-3 py-2 text-sm text-ink/75"
          role="status"
        >
          Vehicle positions are shown, but next-stop details are temporarily
          unavailable: {vehicles.nextStopError}
        </p>
      )}
      {vehicles.status === 'success' && vehicles.refreshError && (
        <p
          className="mt-3 rounded-xl border border-line-orange/20 bg-line-orange/5 px-3 py-2 text-sm text-ink/75"
          role="status"
        >
          Vehicle refresh failed: {vehicles.refreshError}
        </p>
      )}

      <p className="mt-3 px-1 text-xs text-ink/55">
        MBTA route geometry, stations & live vehicles · Map tiles by OpenStreetMap
        contributors.
      </p>
    </section>
  )
}
