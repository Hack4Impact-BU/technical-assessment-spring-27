// VehicleMarker.tsx — one vehicle on the map: a colored dot with an arrow pointing where it's heading,
// plus a popup with details when clicked.

import L from 'leaflet'
import { memo, useEffect, useState } from 'react'
import { Marker, Popup } from 'react-leaflet'
import { fetchStopName, fetchTripHeadsign } from '../../api/mbta'
import type { Route, Vehicle } from '../../api/types'
import { mph, statusPhrase } from '../../lib/format'
import { LINE_BY_ID, lineForRoute } from '../../lib/lines'
import { LinePill } from '../LinePill'

// Leaflet "divIcon" = a marker made of our own HTML instead of an image.
// Creating icons is relatively expensive, so we cache them by color + bearing
// (bearing rounded to 10°, so there are at most 36 icons per color).
const iconCache = new Map<string, L.DivIcon>()

function vehicleIcon(color: string, bearing: number): L.DivIcon {
  const rounded = (Math.round(bearing / 10) * 10) % 360
  const key = `${color}-${rounded}`
  let icon = iconCache.get(key)
  if (!icon) {
    icon = L.divIcon({
      className: 'vehicle-icon',
      iconSize: [26, 26],
      iconAnchor: [13, 13], // the point of the icon that sits exactly on the coordinates (its center)
      popupAnchor: [0, -12],
      html: `<svg viewBox="0 0 26 26" style="transform: rotate(${rounded}deg)">
               <path d="M13 1 L17 7 H9 Z" fill="${color}" />
               <circle cx="13" cy="14" r="7.5" fill="${color}" stroke="white" stroke-width="2.5" />
             </svg>`,
    })
    iconCache.set(key, icon)
  }
  return icon
}

interface Props {
  vehicle: Vehicle
  route?: Route
}

// memo() = skip re-rendering this marker if its props didn't change.
// With hundreds of markers and updates every second, that saves a lot of work.
export const VehicleMarker = memo(function VehicleMarker({ vehicle, route }: Props) {
  const line = LINE_BY_ID[lineForRoute(vehicle.routeId)]
  return (
    <Marker position={[vehicle.latitude, vehicle.longitude]} icon={vehicleIcon(line.color, vehicle.bearing)}>
      <Popup>
        <VehicleDetails vehicle={vehicle} route={route} />
      </Popup>
    </Marker>
  )
})

/** Popup contents. React Leaflet only renders this while the popup is open,
 *  so the extra API calls for the stop name and headsign happen only when you click. */
function VehicleDetails({ vehicle, route }: Props) {
  const [stopName, setStopName] = useState<string | null>(null)
  const [headsign, setHeadsign] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false // ignore late responses if the popup closed or the vehicle moved on
    if (vehicle.stopId) {
      fetchStopName(vehicle.stopId)
        .then((name) => !cancelled && setStopName(name))
        .catch(() => !cancelled && setStopName('Unknown stop'))
    }
    if (vehicle.tripId) {
      fetchTripHeadsign(vehicle.tripId)
        .then((h) => !cancelled && setHeadsign(h))
        .catch(() => undefined)
    }
    return () => {
      cancelled = true
    }
  }, [vehicle.stopId, vehicle.tripId])

  const directionName = route?.directionNames[vehicle.directionId] ?? ''
  const destination = headsign ?? route?.directionDestinations[vehicle.directionId] ?? '…'
  const stopLabel = vehicle.currentStatus === 'STOPPED_AT' ? 'Current stop' : 'Next stop'

  return (
    <div className="vehicle-popup">
      <div className="vehicle-popup-title">
        <LinePill routeId={vehicle.routeId} route={route} />
        <strong>
          {route?.type === 3 ? 'Bus' : 'Train'} #{vehicle.label}
        </strong>
      </div>
      <dl>
        <dt>Direction</dt>
        <dd>
          {directionName} to <strong>{destination}</strong>
        </dd>
        <dt>Status</dt>
        <dd>
          {statusPhrase(vehicle.currentStatus)} {stopName ?? '…'}
        </dd>
        <dt>{stopLabel}</dt>
        <dd>{stopName ?? 'Loading…'}</dd>
        {vehicle.speed !== null && (
          <>
            <dt>Speed</dt>
            <dd>{mph(vehicle.speed)} mph</dd>
          </>
        )}
        <dt>Line</dt>
        <dd>{route?.longName ?? vehicle.routeId}</dd>
      </dl>
    </div>
  )
}
