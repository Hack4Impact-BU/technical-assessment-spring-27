import { useState } from 'react'
import VehicleMap from '../components/VehicleMap'
import LineFilter from '../components/LineFilter'
import { LINES, getLineId } from '../lines'

function MapView({ vehicles, stopsById, routesById, shapes }) {
  const [selectedLines, setSelectedLines] = useState(LINES.map((line) => line.id))
  const [search, setSearch] = useState('')

  function toggleLine(lineId) {
    setSelectedLines((current) =>
      current.includes(lineId)
        ? current.filter((id) => id !== lineId)
        : [...current, lineId]
    )
  }

  const query = search.trim().toLowerCase()
  const filteredVehicles = vehicles.filter((v) => {
    const routeId = v.relationships.route.data?.id ?? ''
    if (!selectedLines.includes(getLineId(routeId))) return false
    if (query === '') return true

    const stopId = v.relationships.stop.data?.id
    const stopName = stopsById[stopId]?.attributes.name ?? ''
    return stopName.toLowerCase().includes(query) || routeId.toLowerCase().includes(query)
  })

  const visibleShapes = shapes.filter((shape) => selectedLines.includes(getLineId(shape.routeId)))

  return (
    <section className="map-view">
      <div className="map-toolbar">
        <LineFilter selectedLines={selectedLines} onToggle={toggleLine} />
        <div className="map-search-row">
          <input
            type="search"
            className="search"
            placeholder="Search stops (e.g. Kenmore)"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <span className="map-count">
            Showing {filteredVehicles.length} of {vehicles.length} trains
          </span>
        </div>
      </div>

      <div className="map-shell">
        <VehicleMap
          vehicles={filteredVehicles}
          stopsById={stopsById}
          routesById={routesById}
          shapes={visibleShapes}
        />
      </div>
    </section>
  )
}

export default MapView