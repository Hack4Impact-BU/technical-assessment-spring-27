// RouteShapes.tsx — draws the real track/route lines (from the /shapes endpoint) under the vehicles.
//
// The API sends each shape as an "encoded polyline": a compact text format (invented by Google)
// that packs hundreds of lat/lng points into one short string. @mapbox/polyline decodes it
// back into [[lat, lng], [lat, lng], …], which Leaflet's <Polyline> can draw.

import polyline from '@mapbox/polyline'
import type { LatLngTuple } from 'leaflet'
import { useEffect, useState } from 'react'
import { Polyline } from 'react-leaflet'
import { fetchShapes } from '../../api/mbta'
import { LINE_BY_ID, LINE_ROUTE_IDS, type LineId } from '../../lib/lines'

type RailLine = Exclude<LineId, 'Bus'>
type Paths = LatLngTuple[][]

// Module-level cache: survives switching tabs, so each line's shapes are downloaded only once.
// We store the Promise itself, so two requests for the same line at the same time share one fetch.
const shapeCache = new Map<RailLine, Promise<Paths>>()

function loadShapes(line: RailLine): Promise<Paths> {
  let promise = shapeCache.get(line)
  if (!promise) {
    promise = fetchShapes(LINE_ROUTE_IDS[line]).then((shapes) =>
      shapes.map((s) => polyline.decode(s.polyline) as LatLngTuple[]),
    )
    promise.catch(() => shapeCache.delete(line)) // failed → allow a retry later
    shapeCache.set(line, promise)
  }
  return promise
}

export function RouteShapes({ lines }: { lines: LineId[] }) {
  const [paths, setPaths] = useState<Partial<Record<RailLine, Paths>>>({})
  const railLines = lines.filter((l): l is RailLine => l !== 'Bus')
  // railLines is a new array every render; a string only changes when the selection really changes,
  // so we use it as the effect dependency.
  const railKey = railLines.join(',')

  useEffect(() => {
    let cancelled = false
    const wanted = railKey ? (railKey.split(',') as RailLine[]) : []
    for (const line of wanted) {
      loadShapes(line)
        .then((p) => {
          if (!cancelled) setPaths((prev) => (prev[line] ? prev : { ...prev, [line]: p }))
        })
        .catch(() => undefined)
    }
    return () => {
      cancelled = true
    }
  }, [railKey])

  return (
    <>
      {railLines.flatMap((line) =>
        (paths[line] ?? []).map((positions, i) => (
          <Polyline
            key={`${line}-${i}`}
            positions={positions}
            pathOptions={{
              color: LINE_BY_ID[line].color,
              weight: line === 'CommuterRail' ? 3 : 5,
              opacity: 0.55,
              interactive: false, // clicks go through to the map, not the line
            }}
          />
        )),
      )}
    </>
  )
}
