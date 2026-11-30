import { MapContainer, TileLayer, CircleMarker, Popup, Pane, Polyline } from 'react-leaflet'
import { getLineColor } from '../lines'

const BOSTON = [42.3601, -71.0589]

const STATUS_TEXT = {
  IN_TRANSIT_TO: 'In transit to',
  INCOMING_AT: 'Arriving at',
  STOPPED_AT: 'Stopped at',
}

function VehicleMap({ vehicles, stopsById, routesById, shapes }) {
  return (
    <MapContainer center={BOSTON} zoom={12} className="vehicle-map">
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      {/* Route lines go in their own pane underneath the trains, so they never
          cover the dots, even after a line is filtered off and back on. */}
      <Pane name="route-lines" style={{ zIndex: 350 }}>
        {shapes.map((shape) => (
          <Polyline
            key={shape.id}
            positions={shape.positions}
            interactive={false}
            pathOptions={{ color: getLineColor(shape.routeId), weight: 4, opacity: 0.55 }}
          />
        ))}
      </Pane>

      {vehicles.map((v) => {
        const { latitude, longitude, current_status, label, updated_at, direction_id } = v.attributes
        const routeId = v.relationships.route.data?.id ?? 'No route'
        const route = routesById[routeId]
        const lineName = route?.attributes.long_name ?? routeId
        const destination = route?.attributes.direction_destinations?.[direction_id]
        const stopId = v.relationships.stop.data?.id
        const stopName = stopsById[stopId]?.attributes.name ?? 'unknown stop'

        return (
          <CircleMarker
            key={v.id}
            center={[latitude, longitude]}
            radius={7}
            pathOptions={{
              color: 'white',
              weight: 2,
              fillColor: getLineColor(routeId),
              fillOpacity: 1,
            }}
          >
            <Popup>
              <strong>{lineName}</strong>
              {destination && <> → {destination}</>}
              <br />
              {STATUS_TEXT[current_status] ?? current_status} {stopName}
              <br />
              <small>Car {label} · Updated {new Date(updated_at).toLocaleTimeString()}</small>
            </Popup>
          </CircleMarker>
        )
      })}
    </MapContainer>
  )
}

export default VehicleMap