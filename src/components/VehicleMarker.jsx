import { memo, useMemo } from 'react'
import { Marker, Popup } from 'react-leaflet'
import L from 'leaflet'
import { STATUS_TEXT, lineForRoute } from '../constants/lines'

function makeIcon(color, bearing, isBus) {
  return L.divIcon({
    className: 'vehicle-icon',
    iconSize: [26, 26],
    iconAnchor: [13, 13],
    popupAnchor: [0, -12],
    html: `
      <div class="vehicle${isBus ? ' bus' : ''}" style="--c:${color}">
        <div class="vehicle-arrow" style="transform: rotate(${bearing}deg)"></div>
        <div class="vehicle-dot"></div>
      </div>`,
  })
}

function timeAgo(iso) {
  const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000)
  if (s < 60) return `${Math.max(s, 0)}s ago`
  return `${Math.round(s / 60)} min ago`
}

function VehicleMarker({ vehicle, route }) {
  const line = lineForRoute(vehicle.routeId)
  const color = line?.color ?? '#888'
  const isBus = line?.id === 'silver'
  // Round the bearing so tiny changes don't rebuild the icon on every poll.
  const bearing = Math.round(vehicle.bearing / 5) * 5
  const icon = useMemo(() => makeIcon(color, bearing, isBus), [color, bearing, isBus])

  const routeName = isBus ? route?.shortName || route?.name : route?.name
  const direction = route?.directionNames?.[vehicle.directionId]
  const destination = vehicle.headsign ?? route?.destinations?.[vehicle.directionId]

  return (
    <Marker position={[vehicle.lat, vehicle.lng]} icon={icon}>
      <Popup>
        <div className="popup" style={{ '--c': color }}>
          <div className="popup-head">
            <span className="popup-route">{routeName ?? vehicle.routeId}</span>
            <span className="popup-car">#{vehicle.label}</span>
          </div>
          {destination && <div className="popup-dest">to {destination}</div>}
          <dl>
            <dt>Direction</dt>
            <dd>{direction ?? '–'}</dd>
            <dt>Status</dt>
            <dd>{STATUS_TEXT[vehicle.status] ?? vehicle.status ?? '–'}</dd>
            <dt>{vehicle.status === 'STOPPED_AT' ? 'Current stop' : 'Next stop'}</dt>
            <dd>{vehicle.stopName ?? '–'}</dd>
            {vehicle.speed != null && (
              <>
                <dt>Speed</dt>
                <dd>{Math.round(vehicle.speed * 2.237)} mph</dd>
              </>
            )}
          </dl>
          <div className="popup-foot">GPS updated {timeAgo(vehicle.updatedAt)}</div>
        </div>
      </Popup>
    </Marker>
  )
}

export default memo(VehicleMarker)
