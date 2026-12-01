import { fetchCollection } from "./api";
import snapshot from "./route-shapes.snapshot.json";

export type RouteShape = {
  id: string;
  routeId: string;
  coordinates: [number, number][];
};
type EncodedShape = { id: string; polyline: string };
const precomputed = snapshot.routes as Record<string, EncodedShape[]>;
const colors = snapshot.colors as Record<string, string>;
const decoded = new Map<string, RouteShape[]>();
export const PRECOMPUTED_ROUTE_IDS = Object.keys(precomputed);

export function precomputedRouteColor(routeId: string): string | undefined {
  const color = colors[routeId];
  return typeof color === "string" && /^[\da-f]{6}$/i.test(color)
    ? `#${color}`
    : undefined;
}

export function hasPrecomputedRouteShapes(routeId: string): boolean {
  return Object.hasOwn(precomputed, routeId);
}

// MBTA shapes use Google's encoded polyline format, with five decimal places.
export function decodePolyline(encoded: string): [number, number][] {
  const points: [number, number][] = [];
  let index = 0;
  let latitude = 0;
  let longitude = 0;
  const read = () => {
    let result = 0;
    let shift = 0;
    let value: number;
    do {
      if (index >= encoded.length || shift > 30)
        throw new Error("Invalid polyline");
      value = encoded.charCodeAt(index++) - 63;
      if (value < 0 || value > 63) throw new Error("Invalid polyline");
      result |= (value & 31) << shift;
      shift += 5;
    } while (value >= 32);
    return result & 1 ? ~(result >> 1) : result >> 1;
  };
  while (index < encoded.length) {
    latitude += read();
    longitude += read();
    const point: [number, number] = [latitude / 100000, longitude / 100000];
    if (Math.abs(point[0]) > 90 || Math.abs(point[1]) > 180)
      throw new Error("Invalid coordinate");
    points.push(point);
  }
  return points;
}

function decodeShapes(routeId: string, shapes: EncodedShape[]): RouteShape[] {
  const seen = new Set<string>();
  return shapes.flatMap((shape) => {
    if (seen.has(shape.polyline)) return [];
    seen.add(shape.polyline);
    try {
      const coordinates = decodePolyline(shape.polyline);
      return coordinates.length > 1
        ? [{ id: shape.id, routeId, coordinates }]
        : [];
    } catch {
      return [];
    }
  });
}

export function precomputedRouteShapes(
  routeId: string,
): RouteShape[] | undefined {
  if (!hasPrecomputedRouteShapes(routeId)) return undefined;
  if (!decoded.has(routeId))
    decoded.set(routeId, decodeShapes(routeId, precomputed[routeId]));
  return decoded.get(routeId);
}

export async function loadRouteShapes(
  routeId: string,
  signal: AbortSignal,
): Promise<RouteShape[]> {
  const params = new URLSearchParams({
    "filter[route]": routeId,
    "page[limit]": "100",
  });
  const doc = await fetchCollection(`/shapes?${params}`, signal);
  return decodeShapes(
    routeId,
    doc.data.flatMap((shape) =>
      typeof shape.attributes.polyline === "string"
        ? [{ id: shape.id, polyline: shape.attributes.polyline }]
        : [],
    ),
  );
}
