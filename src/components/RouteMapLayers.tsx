import { useEffect } from 'react'
import { CircleMarker, Polyline, Popup, Tooltip, useMap } from 'react-leaflet'
import type { MapStop, RouteShape } from '../hooks/useRouteMapData'

type RouteMapLayersProps = {
  color: string
  onStopSelect: (stop: MapStop) => void
  shapes: RouteShape[]
  stops: MapStop[]
}

export function RouteMapLayers({
  color,
  onStopSelect,
  shapes,
  stops,
}: RouteMapLayersProps) {
  return (
    <>
      <FitMapToRoute shapes={shapes} stops={stops} />
      {shapes.map((shape) => (
        <AnimatedRoute
          color={color}
          key={shape.id}
          positions={shape.positions}
        />
      ))}
      {stops.map((stop) => (
        <CircleMarker
          center={[stop.latitude, stop.longitude]}
          eventHandlers={{ click: () => onStopSelect(stop) }}
          key={stop.id}
          pathOptions={{
            color: '#fffaf5',
            fillColor: color,
            fillOpacity: 1,
            weight: 2,
          }}
          radius={6}
        >
          <Tooltip direction="top" offset={[0, -8]}>
            {stop.name}
          </Tooltip>
          <Popup>
            <div className="min-w-32">
              <p className="font-semibold">{stop.name}</p>
              {stop.municipality && (
                <p className="mt-0.5 text-xs text-ink/60">
                  {stop.municipality}
                </p>
              )}
            </div>
          </Popup>
        </CircleMarker>
      ))}
    </>
  )
}

type AnimatedRouteProps = {
  color: string
  positions: [number, number][]
}

function AnimatedRoute({ color, positions }: AnimatedRouteProps) {
  return (
    <Polyline
      pathOptions={{
        color,
        className: 'route-line-draw',
        lineCap: 'round',
        lineJoin: 'round',
        opacity: 0.9,
        weight: 5,
      }}
      positions={positions}
    />
  )
}

function FitMapToRoute({
  shapes,
  stops,
}: Pick<RouteMapLayersProps, 'shapes' | 'stops'>) {
  const map = useMap()

  useEffect(() => {
    const positions = shapes.flatMap((shape) => shape.positions)
    if (positions.length > 0) {
      map.fitBounds(positions, { maxZoom: 14, padding: [32, 32] })
      return
    }

    if (stops.length > 0) {
      map.fitBounds(
        stops.map((stop) => [stop.latitude, stop.longitude]),
        { maxZoom: 14, padding: [32, 32] },
      )
    }
  }, [map, shapes, stops])

  return null
}
