// MapPage.tsx — the Live Map view: Greater Boston with route lines and live vehicles.

import 'leaflet/dist/leaflet.css' // Leaflet's own styles (tiles, popups, zoom buttons)
import { MapContainer, TileLayer } from 'react-leaflet'
import { RouteShapes } from '../components/map/RouteShapes'
import { VehicleMarker } from '../components/map/VehicleMarker'
import { useTransit } from '../context/transit'

// Free, keyless, muted gray map tiles from Esri, so the colorful lines stand out.
// A base layer (land, water, roads) plus a "reference" layer of place names on top.
// In dark mode, CSS inverts these same tiles (see .leaflet-tile-pane in index.css).
const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas'

export default function MapPage() {
  const { visibleVehicles, routes, selectedLines, loading } = useTransit()

  return (
    <div className="map-card card">
      <MapContainer center={[42.3555, -71.064]} zoom={12} maxZoom={16} className="map">
        <TileLayer
          url={`${ESRI}/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}`}
          attribution="Tiles &copy; Esri, HERE, Garmin, &copy; OpenStreetMap contributors"
        />
        <TileLayer url={`${ESRI}/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}`} />
        <RouteShapes lines={selectedLines} />
        {visibleVehicles.map((v) => (
          <VehicleMarker key={v.id} vehicle={v} route={routes[v.routeId]} />
        ))}
      </MapContainer>

      <div className="map-overlay">
        {loading
          ? 'Finding trains…'
          : visibleVehicles.length
            ? `${visibleVehicles.length} vehicles · tap one for details`
            : 'No vehicles match your filters'}
      </div>
    </div>
  )
}
