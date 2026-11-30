// RouteShapes.tsx — draws the real route lines (from /shapes) underneath the vehicles.
// The API sends each line as an "encoded polyline": hundreds of lat/lng points packed into one short
// string. @mapbox/polyline decodes it back into [[lat, lng], …] for Leaflet's <Polyline>.

import polyline from '@mapbox/polyline'
import type { LatLngTuple } from 'leaflet'
import { useEffect, useState } from 'react'
import { Polyline } from 'react-leaflet'
import { fetchShapes } from '../../api/mbta'
import { LINE_BY_ID, LINE_ROUTE_IDS, type LineId } from '../../lib/lines'

type RailLine = keyof typeof LINE_ROUTE_IDS // every line except Bus
type Paths = LatLngTuple[][]

// Module-level cache (outside the component), so it survives switching tabs: each line downloads once.
// We cache the Promise itself, so two requests for the same line at once share one fetch.
const cache = new Map<RailLine, Promise<Paths>>()

function loadShapes(line: RailLine): Promise<Paths> {
  if (!cache.has(line)) {
    const promise = fetchShapes(LINE_ROUTE_IDS[line]).then((encoded) => encoded.map((p) => polyline.decode(p) as LatLngTuple[]))
    promise.catch(() => cache.delete(line)) // failed → allow a retry next time
    cache.set(line, promise)
  }
  return cache.get(line)!
}

export function RouteShapes({ lines }: { lines: LineId[] }) {
  const [paths, setPaths] = useState<Partial<Record<RailLine, Paths>>>({})
  const railLines = lines.filter((l): l is RailLine => l !== 'Bus')
  const key = railLines.join(',') // a string only changes when the selection really changes

  useEffect(() => {
    let active = true
    for (const line of key.split(',').filter(Boolean) as RailLine[]) {
      loadShapes(line).then((p) => active && setPaths((prev) => ({ ...prev, [line]: p })), () => {})
    }
    return () => {
      active = false
    }
  }, [key])

  return railLines.flatMap((line) =>
    (paths[line] ?? []).map((positions, i) => (
      <Polyline
        key={`${line}-${i}`}
        positions={positions}
        pathOptions={{ color: LINE_BY_ID[line].color, weight: line === 'CommuterRail' ? 3 : 5, opacity: 0.6, interactive: false }}
      />
    )),
  )
}
