// MapPage.tsx — the Live Map view: Greater Boston with route lines and live vehicles.

import 'leaflet/dist/leaflet.css' // Leaflet's own styles (tiles, popups, zoom buttons)
import type { LatLngTuple } from 'leaflet'
import { MapContainer, TileLayer } from 'react-leaflet'
import { RouteShapes } from '../components/map/RouteShapes'
import { VehicleMarker } from '../components/map/VehicleMarker'
import { useTheme } from '../context/theme'
import { useTransit } from '../context/transit'

const BOSTON_CENTER: LatLngTuple = [42.3555, -71.064] // roughly Downtown Crossing

// Free, keyless map tiles from Esri's muted gray "Canvas" basemaps: a quiet background
// that lets the colorful lines and vehicles stand out. Each theme gets a base layer
// (land, water, roads) plus a "reference" layer on top with place/street names.
const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas'
const TILES = {
  light: {
    base: `${ESRI}/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}`,
    labels: `${ESRI}/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}`,
  },
  dark: {
    base: `${ESRI}/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}`,
    labels: `${ESRI}/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}`,
  },
}
const ATTRIBUTION = 'Tiles &copy; Esri &mdash; Esri, HERE, Garmin, &copy; OpenStreetMap contributors'

export function MapPage() {
  const { visibleVehicles, routes, selectedLines, loading } = useTransit()
  const { theme } = useTheme()

  return (
    <div className="map-page">
      <div className="map-card card">
        <MapContainer center={BOSTON_CENTER} zoom={12} maxZoom={16} className="map" scrollWheelZoom>
          {/* key={theme} → React swaps the tile layers when the theme changes */}
          <TileLayer key={`${theme}-base`} url={TILES[theme].base} attribution={ATTRIBUTION} maxZoom={16} />
          <TileLayer key={`${theme}-labels`} url={TILES[theme].labels} maxZoom={16} />
          <RouteShapes lines={selectedLines} />
          {visibleVehicles.map((vehicle) => (
            <VehicleMarker key={vehicle.id} vehicle={vehicle} route={routes[vehicle.routeId]} />
          ))}
        </MapContainer>

        <div className="map-overlay">
          {loading ? 'Finding trains…' : `${visibleVehicles.length} vehicles on the map · tap one for details`}
        </div>
      </div>
    </div>
  )
}
