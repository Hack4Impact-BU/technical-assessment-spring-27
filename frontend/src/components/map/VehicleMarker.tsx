// VehicleMarker.tsx — one vehicle on the map: a dot in its line's color with an arrow showing which
// way it's heading, plus a details popup when clicked.

import L from 'leaflet'
import { memo, useEffect, useState } from 'react'
import { Marker, Popup } from 'react-leaflet'
import { lookup } from '../../api/mbta'
import type { Route, Vehicle } from '../../api/types'
import { STATUS_LABEL } from '../../lib/format'
import { LINE_BY_ID, lineForRoute } from '../../lib/lines'
import { LinePill } from '../LinePill'

// A Leaflet "divIcon" is a marker drawn with our own HTML/SVG. Creating one is relatively expensive,
// so we cache them by color + bearing (rounded to 10°, so at most 36 icons per color).
const iconCache = new Map<string, L.DivIcon>()

function vehicleIcon(color: string, bearing: number): L.DivIcon {
  const angle = (Math.round(bearing / 10) * 10) % 360
  const key = `${color}-${angle}`
  if (!iconCache.has(key)) {
    iconCache.set(
      key,
      L.divIcon({
        className: 'vehicle-icon',
        iconSize: [22, 22],
        popupAnchor: [0, -10],
        html: `<svg viewBox="0 0 22 22"><g transform="rotate(${angle} 11 11)" fill="${color}">
                 <path d="M11 0 14.5 5h-7z"/><circle cx="11" cy="11" r="6.5" stroke="#fff" stroke-width="2.5"/>
               </g></svg>`,
      }),
    )
  }
  return iconCache.get(key)!
}

interface Props {
  vehicle: Vehicle
  route?: Route
}

// memo() = skip re-rendering this marker when its props haven't changed. With hundreds of markers
// and updates every second, that saves a lot of work.
export const VehicleMarker = memo(function VehicleMarker({ vehicle, route }: Props) {
  return (
    <Marker
      position={[vehicle.latitude, vehicle.longitude]}
      icon={vehicleIcon(LINE_BY_ID[lineForRoute(vehicle.routeId)].color, vehicle.bearing)}
    >
      <Popup>
        <VehicleDetails vehicle={vehicle} route={route} />
      </Popup>
    </Marker>
  )
})

/** Popup contents. React Leaflet only renders this while the popup is open, so the two extra
 *  API calls (stop name, destination) only happen when someone clicks a vehicle. */
function VehicleDetails({ vehicle, route }: Props) {
  const [stopName, setStopName] = useState('…')
  const [headsign, setHeadsign] = useState<string>()

  useEffect(() => {
    let active = true // ignore late answers if the popup has closed or the vehicle moved on
    if (vehicle.stopId) lookup(`/stops/${vehicle.stopId}`, 'name').then((n) => active && setStopName(n), () => active && setStopName('Unknown'))
    if (vehicle.tripId) lookup(`/trips/${vehicle.tripId}`, 'headsign').then((h) => active && setHeadsign(h), () => {})
    return () => {
      active = false
    }
  }, [vehicle.stopId, vehicle.tripId])

  const destination = headsign ?? route?.directionDestinations[vehicle.directionId] ?? '…'

  return (
    <div className="vehicle-popup">
      <div className="vehicle-popup-title">
        <LinePill routeId={vehicle.routeId} route={route} />
        <strong>{route?.type === 3 ? 'Bus' : 'Train'} #{vehicle.label}</strong>
      </div>
      <dl>
        <dt>Direction</dt>
        <dd>
          {route?.directionNames[vehicle.directionId]} to <strong>{destination}</strong>
        </dd>
        <dt>Status</dt>
        <dd>{STATUS_LABEL[vehicle.currentStatus]}</dd>
        <dt>{vehicle.currentStatus === 'STOPPED_AT' ? 'At stop' : 'Next stop'}</dt>
        <dd>{vehicle.stopId ? stopName : 'Unknown'}</dd>
        {vehicle.speed !== null && (
          <>
            <dt>Speed</dt>
            <dd>{Math.round(vehicle.speed * 2.237)} mph</dd>
          </>
        )}
      </dl>
    </div>
  )
}
