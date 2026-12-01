import { memo, useEffect, useMemo, useRef, useState } from "react";
import {
  CircleMarker,
  MapContainer,
  Popup,
  Polyline,
  TileLayer,
  useMap,
  useMapEvents,
} from "react-leaflet";
import { LocateFixed } from "lucide-react";
import { SVG } from "leaflet";
import type { LatLng, Map as LeafletMap } from "leaflet";
import {
  hasCoordinates,
  DEFAULT_SUBWAY_COLORS,
  STATUS_LABELS,
  type Vehicle,
  type Route,
} from "../data/types";
import { timeLabel } from "../format";
import { precomputedRouteColor, type RouteShape } from "../data/shapes";

const CENTER: [number, number] = [42.347, -71.075];
type WheelZoomMap = LeafletMap & {
  _stop(): LeafletMap;
  _moveStart(zoomChanged: boolean, noMoveStart: boolean): LeafletMap;
  _move(
    center: LatLng,
    zoom: number,
    data?: { pinch: boolean; round: boolean },
  ): LeafletMap;
  _moveEnd(zoomChanged: boolean): LeafletMap;
};
function SmoothWheelZoom() {
  const map = useMap();
  useEffect(() => {
    const container = map.getContainer();
    // Leaflet 1.9's pinch-zoom path preserves existing tiles between fractional frames.
    const wheelMap = map as WheelZoomMap;
    let targetZoom = map.getZoom();
    let anchor = map.getSize().divideBy(2);
    let frame = 0;
    let previousTime = 0;
    let active = false;
    let updating = false;
    const centerForZoom = (zoom: number) => {
      const centerPoint = map.getSize().divideBy(2);
      const scale = map.getZoomScale(zoom);
      const offset = anchor.subtract(centerPoint).multiplyBy(1 - 1 / scale);
      return map.containerPointToLatLng(centerPoint.add(offset));
    };
    const finish = () => {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      previousTime = 0;
      if (active) {
        active = false;
        updating = true;
        map.fire("zoom");
        wheelMap._moveEnd(true);
        updating = false;
      }
      targetZoom = map.getZoom();
    };
    const move = (time: number) => {
      frame = 0;
      const current = map.getZoom();
      const difference = targetZoom - current;
      if (Math.abs(difference) < 0.001) {
        finish();
        return;
      }
      const elapsed = previousTime ? Math.min(time - previousTime, 50) : 16;
      previousTime = time;
      const next = current + difference * (1 - Math.exp(-elapsed / 85));
      updating = true;
      wheelMap._move(centerForZoom(next), next, { pinch: true, round: false });
      updating = false;
      frame = requestAnimationFrame(move);
    };
    const onWheel = (event: WheelEvent) => {
      if (!event.deltaY) return;
      event.preventDefault();
      event.stopPropagation();
      const pixels =
        event.deltaY *
        (event.deltaMode === 1
          ? 20
          : event.deltaMode === 2
            ? map.getSize().y
            : 1);
      const previousTarget = active ? targetZoom : map.getZoom();
      const nextTarget = Math.max(
        map.getMinZoom(),
        Math.min(map.getMaxZoom(), previousTarget - pixels / 110),
      );
      if (Math.abs(nextTarget - previousTarget) < 0.001) return;
      targetZoom = nextTarget;
      anchor = map.mouseEventToContainerPoint(event);
      if (!active) {
        wheelMap._stop();
        active = true;
        updating = true;
        wheelMap._moveStart(true, false);
        updating = false;
      }
      if (!frame) frame = requestAnimationFrame(move);
    };
    const onMoveStart = () => {
      if (!updating && active) finish();
    };
    map.on("movestart", onMoveStart);
    container.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      container.removeEventListener("wheel", onWheel);
      map.off("movestart", onMoveStart);
      finish();
    };
  }, [map]);
  return null;
}

function MapControls({ selected }: { selected: Vehicle | undefined }) {
  const [zoom, setZoom] = useState(12);
  const centeredSelection = useRef<string | null>(null);
  const map = useMapEvents({
    zoom: (event) => setZoom(event.target.getZoom()),
  });
  useEffect(() => {
    if (!selected) {
      centeredSelection.current = null;
    } else if (
      selected.id !== centeredSelection.current &&
      hasCoordinates(selected)
    ) {
      centeredSelection.current = selected.id;
      map.setView([selected.latitude, selected.longitude], 14);
    }
  }, [selected, map]);
  return (
    <>
      <button className="map-reset" onClick={() => map.setView(CENTER, 12)}>
        <LocateFixed size={15} /> Recenter
      </button>
      <output className="visually-hidden" aria-live="off">
        Map zoom: {Number(zoom.toFixed(3))}
      </output>
    </>
  );
}

type MapLayersProps = {
  vehicles: Vehicle[];
  routes: Route[];
  selectedId: string | null;
  shapes: RouteShape[];
  showVehicles: boolean;
};

const RouteLine = memo(function RouteLine({
  shape,
  color,
}: {
  shape: RouteShape;
  color: string;
}) {
  return (
    <Polyline
      positions={shape.coordinates}
      interactive={false}
      pathOptions={{ color, weight: 3, opacity: 0.5 }}
    />
  );
});

function MapLayers({
  vehicles,
  routes,
  selectedId,
  shapes,
  showVehicles,
}: MapLayersProps) {
  const map = useMap();
  const zooming = useRef(false);
  const routesById = useMemo(
    () => new Map(routes.map((route) => [route.id, route])),
    [routes],
  );

  useEffect(() => {
    const start = () => {
      zooming.current = true;
    };
    const end = () => {
      zooming.current = false;
    };
    map.on("zoomstart", start);
    map.on("zoomend", end);
    return () => {
      map.off("zoomstart", start);
      map.off("zoomend", end);
    };
  }, [map]);

  useEffect(() => {
    if (!zooming.current) return;
    // React Leaflet redraws changed paths in the map's current pixel space.
    // Rebase the SVG after its children update so its zoom transform and every
    // newly projected vehicle or route use the same coordinates as the tiles.
    map.eachLayer((layer) => {
      if (layer instanceof SVG) (layer as SVG & { _reset(): void })._reset();
    });
  });

  return (
    <>
      {shapes.map((shape) => (
        <RouteLine
          key={`${shape.routeId}:${shape.id}`}
          shape={shape}
          color={
            routesById.get(shape.routeId)?.color ??
            precomputedRouteColor(shape.routeId) ??
            DEFAULT_SUBWAY_COLORS[shape.routeId] ??
            "#666"
          }
        />
      ))}
      {showVehicles &&
        vehicles.filter(hasCoordinates).map((v) => {
          const route = routesById.get(v.routeId);
          return (
            <CircleMarker
              key={v.id}
              center={[v.latitude, v.longitude]}
              radius={v.id === selectedId ? 10 : 6}
              pathOptions={{
                color: "#111111",
                weight: 1.5,
                fillColor: route?.color ?? "#92ad9a",
                fillOpacity: 1,
              }}
            >
              <Popup>
                <div className="vehicle-popup">
                  <h3>{route?.name ?? v.routeId}</h3>
                  <p className="vehicle-popup-id">Vehicle {v.label}</p>
                  <dl>
                    <dt>Direction</dt>
                    <dd>
                      {v.directionId !== null
                        ? (route?.directions[v.directionId] ?? "Unavailable")
                        : "Unavailable"}
                    </dd>
                    <dt>Destination</dt>
                    <dd>
                      {v.directionId !== null
                        ? (route?.destinations[v.directionId] ?? "Unavailable")
                        : "Unavailable"}
                    </dd>
                    <dt>Status</dt>
                    <dd>{STATUS_LABELS[v.status] ?? "Unavailable"}</dd>
                    <dt>
                      {v.status === "STOPPED_AT" ? "Current stop" : "Next stop"}
                    </dt>
                    <dd>{v.stop?.name ?? "Unavailable"}</dd>
                    <dt>Reported</dt>
                    <dd>{timeLabel(v.updatedAt)}</dd>
                  </dl>
                </div>
              </Popup>
            </CircleMarker>
          );
        })}
    </>
  );
}

export default function VehicleMap({
  vehicles,
  routes,
  selectedId,
  shapes,
  showVehicles,
}: MapLayersProps) {
  return (
    <MapContainer
      center={CENTER}
      zoom={12}
      scrollWheelZoom={false}
      zoomSnap={0}
      className="vehicle-map"
      aria-label="Live transit map of Greater Boston"
    >
      <TileLayer
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      />
      <SmoothWheelZoom />
      <MapControls selected={vehicles.find((v) => v.id === selectedId)} />
      <MapLayers
        vehicles={vehicles}
        routes={routes}
        selectedId={selectedId}
        shapes={shapes}
        showVehicles={showVehicles}
      />
    </MapContainer>
  );
}
