import { lazy, Suspense, useMemo, useState, type CSSProperties } from 'react'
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

const ArrivalTimelineChart = lazy(() =>
  import('./ArrivalTimelineChart').then((module) => ({
    default: module.ArrivalTimelineChart,
  })),
)

type MapPanelProps = {
  onLineChange: (line: TransitLine) => void
  onStopSelect: (stop: MapStop) => void
  selectedLine: TransitLine
  selectedStops: MapStop[]
}

export function MapPanel({
  onLineChange,
  onStopSelect,
  selectedLine,
  selectedStops,
}: MapPanelProps) {
  const [activeTab, setActiveTab] = useState<'map' | 'arrivals'>('map')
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
  const timelineRouteIds =
    selectedLine.id === 'green'
      ? greenBranches.map((branch) => `Green-${branch}`)
      : routeIds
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

      <div
        aria-label="Map and arrival timeline"
        className="mt-4 grid shrink-0 grid-cols-2 rounded-xl border border-white/40 bg-white/25 p-1 backdrop-blur-md"
        role="tablist"
      >
        <button
          aria-controls="route-map-panel"
          aria-selected={activeTab === 'map'}
          className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${
            activeTab === 'map'
              ? 'bg-white/75 text-ink shadow-sm backdrop-blur-md'
              : 'text-ink/60 hover:text-ink'
          }`}
          id="route-map-tab"
          onClick={() => setActiveTab('map')}
          role="tab"
          type="button"
        >
          Map
        </button>
        <button
          aria-controls="arrival-timeline-panel"
          aria-selected={activeTab === 'arrivals'}
          className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${
            activeTab === 'arrivals'
              ? 'bg-white/75 text-ink shadow-sm backdrop-blur-md'
              : 'text-ink/60 hover:text-ink'
          }`}
          id="arrival-timeline-tab"
          onClick={() => setActiveTab('arrivals')}
          role="tab"
          type="button"
        >
          Arrival timeline
        </button>
      </div>

      {selectedLine.id === 'green' && activeTab === 'map' && (
        <GreenBranchFilter
          onToggle={toggleBranch}
          selectedBranches={selectedBranches}
        />
      )}

      {activeTab === 'map' ? (
        <div
          aria-labelledby="route-map-tab"
          className="relative isolate mt-4 h-[420px] shrink-0 overflow-hidden rounded-2xl bg-[#e8e4de] sm:h-[560px] xl:h-auto xl:min-h-[360px] xl:flex-1"
          id="route-map-panel"
          role="tabpanel"
          tabIndex={0}
        >
          <div
            aria-label="Interactive geographic map of Greater Boston"
            className="h-full w-full"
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
          </div>

          <div className="pointer-events-none absolute left-3 top-3 z-[1000] max-w-[calc(100%-24px)] rounded-xl border border-white/55 bg-white/65 px-3 py-2.5 shadow-lg backdrop-blur-xl sm:left-4 sm:top-4">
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
      ) : (
        <div
          aria-labelledby="arrival-timeline-tab"
          className="mt-4 flex min-h-[420px] min-w-0 flex-1 flex-col rounded-2xl border border-white/55 bg-white/35 p-4 shadow-inner backdrop-blur-xl sm:min-h-[560px] sm:p-6 xl:min-h-[360px]"
          id="arrival-timeline-panel"
          role="tabpanel"
          tabIndex={0}
        >
          <Suspense
            fallback={
              <p className="my-auto py-12 text-center text-sm text-ink/60" role="status">
                Preparing the arrival timeline…
              </p>
            }
          >
            <ArrivalTimelineChart
              color={selectedLine.color}
              routeIds={timelineRouteIds}
              stops={selectedStops}
            />
          </Suspense>
        </div>
      )}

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
