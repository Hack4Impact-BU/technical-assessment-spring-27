import { useMemo } from 'react'
import { divIcon } from 'leaflet'
import { Marker, Popup, Tooltip } from 'react-leaflet'
import type { LiveVehicle } from '../hooks/useVehicles'

type VehicleMapLayerProps = {
  color: string
  vehicles: LiveVehicle[]
}

export function VehicleMapLayer({ color, vehicles }: VehicleMapLayerProps) {
  const icon = useMemo(() => createVehiclePinIcon(color), [color])

  return vehicles.map((vehicle) => (
    <Marker
      icon={icon}
      key={vehicle.id}
      position={[vehicle.latitude, vehicle.longitude]}
      riseOnHover
      zIndexOffset={1000}
    >
      <Tooltip direction="top" offset={[0, -8]}>
        {vehicle.label ? `Vehicle ${vehicle.label}` : vehicle.routeName}
      </Tooltip>
      <Popup>
        <article className="min-w-[210px] rounded-xl bg-paper p-3 text-ink">
          <p className="section-eyebrow">Live vehicle</p>
          <h3 className="mt-1 font-semibold">
            {vehicle.routeName}
            {vehicle.label ? ` · ${vehicle.label}` : ''}
          </h3>
          <dl className="mt-3 space-y-2 text-sm">
            <div>
              <dt className="text-xs font-medium text-ink/55">Direction</dt>
              <dd>{vehicle.direction}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-ink/55">Status</dt>
              <dd>{vehicle.status}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-ink/55">Next stop</dt>
              <dd>{vehicle.nextStop}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-ink/55">Bearing</dt>
              <dd>
                {typeof vehicle.bearing === 'number'
                  ? `${Math.round(vehicle.bearing)}°`
                  : 'Not reported'}
              </dd>
            </div>
          </dl>
        </article>
      </Popup>
    </Marker>
  ))
}

function createVehiclePinIcon(color: string) {
  return divIcon({
    className: 'vehicle-map-pin-container',
    html: `<svg aria-hidden="true" class="vehicle-map-pin-svg" viewBox="0 0 26 32" xmlns="http://www.w3.org/2000/svg">
      <path d="M13 1C6.5 1 1.5 6 1.5 12.5 1.5 19.5 13 31 13 31s11.5-11.5 11.5-18.5C24.5 6 19.5 1 13 1Z" fill="${color}" stroke="#fffaf5" stroke-width="1.5"/>
      <rect x="8" y="7" width="10" height="12" rx="3.5" fill="#fffaf5"/>
      <path d="M9.5 10h2.5v2.5H9.5zm4.5 0h2.5v2.5H14z" fill="${color}"/>
      <path d="M9.5 15h7m-6 5-1.5 1.5m7.5-1.5 1.5 1.5" fill="none" stroke="#fffaf5" stroke-linecap="round" stroke-width="1.25"/>
    </svg>`,
    iconAnchor: [13, 31],
    iconSize: [26, 32],
    popupAnchor: [0, -31],
  })
}
