import { useMemo, useState } from 'react'
import { MapContainer, Polyline, TileLayer, ZoomControl } from 'react-leaflet'
import VehicleMarker from '../components/VehicleMarker'
import { BOSTON_CENTER, LINES, lineForRoute } from '../constants/lines'
import { useTransit } from '../context/TransitContext'

export default function LiveMap() {
  const { filteredVehicles, routes, shapes, selectedLines, toggleLine, vehicles, loading } = useTransit()
  const [legendOpen, setLegendOpen] = useState(true)

  const visibleShapes = useMemo(
    () => shapes.filter((s) => selectedLines.has(lineForRoute(s.routeId)?.id)),
    [shapes, selectedLines],
  )

  const counts = useMemo(() => {
    const c = {}
    for (const v of filteredVehicles) {
      const id = lineForRoute(v.routeId)?.id
      c[id] = (c[id] ?? 0) + 1
    }
    return c
  }, [filteredVehicles])

  return (
    <section className="map-view">
      <MapContainer center={BOSTON_CENTER} zoom={12} minZoom={10} maxZoom={18} zoomControl={false} className="map">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a> · Data: MBTA'
          url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
          subdomains="abcd"
        />
        <ZoomControl position="bottomright" />
        {visibleShapes.map((s) => {
          const color = lineForRoute(s.routeId)?.color
          const isBus = lineForRoute(s.routeId)?.id === 'silver'
          return (
            <Polyline
              key={s.id}
              positions={s.points}
              pathOptions={{ color, weight: isBus ? 3 : 4, opacity: 0.55, dashArray: isBus ? '6 6' : null }}
            />
          )
        })}
        {filteredVehicles.map((v) => (
          <VehicleMarker key={v.id} vehicle={v} route={routes[v.routeId]} />
        ))}
      </MapContainer>

      <aside className={`legend${legendOpen ? ' open' : ''}`}>
        <button type="button" className="legend-head" onClick={() => setLegendOpen((o) => !o)} aria-expanded={legendOpen}>
          <span>
            <strong>{filteredVehicles.length}</strong> vehicles on the move
          </span>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
        </button>
        <ul className="legend-list">
          {LINES.map((line) => (
            <li key={line.id}>
              <button
                type="button"
                className={`legend-row${selectedLines.has(line.id) ? '' : ' off'}`}
                style={{ '--line': line.color }}
                onClick={() => toggleLine(line.id)}
              >
                <span className="legend-swatch" />
                <span className="legend-name">{line.label}</span>
                <span className="legend-count">{selectedLines.has(line.id) ? counts[line.id] ?? 0 : '–'}</span>
              </button>
            </li>
          ))}
        </ul>
        <p className="legend-hint">Drag to pan, scroll to zoom, and tap a vehicle for details.</p>
      </aside>

      {loading && vehicles.length === 0 && <div className="map-loading">Finding trains…</div>}
    </section>
  )
}
