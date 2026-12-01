export interface Route {
  id: string;
  name: string;
  shortName: string;
  color: string;
  directions: string[];
  destinations: string[];
  order: number;
  type: number | null;
  mode: ServiceMode;
  listed: boolean;
}

export type ServiceMode =
  "subway" | "silver" | "commuter" | "bus" | "ferry" | "other";
export type ServiceSelection = ServiceMode | "all";
export const DEFAULT_SUBWAY_ROUTES = [
  "Red",
  "Orange",
  "Blue",
  "Green-B",
  "Green-C",
  "Green-D",
  "Green-E",
  "Mattapan",
];
export const DEFAULT_SUBWAY_COLORS: Record<string, string> = {
  Red: "#DA291C",
  Orange: "#ED8B00",
  Blue: "#003DA5",
  "Green-B": "#00843D",
  "Green-C": "#00843D",
  "Green-D": "#00843D",
  "Green-E": "#00843D",
  Mattapan: "#DA291C",
};
export const SERVICE_MODES: {
  id: ServiceMode;
  label: string;
  color: string;
}[] = [
  { id: "subway", label: "Subway", color: "#da291c" },
  { id: "silver", label: "Silver Line", color: "#7c878e" },
  { id: "commuter", label: "Commuter Rail", color: "#80276c" },
  { id: "bus", label: "Bus", color: "#ffc72c" },
  { id: "ferry", label: "Ferry", color: "#008eaa" },
  { id: "other", label: "Other", color: "#768278" },
];

export function serviceMode(
  type: number | null,
  shortName: string,
): ServiceMode {
  if (type === 0 || type === 1) return "subway";
  if (type === 2) return "commuter";
  if (type === 3) return /^SL/i.test(shortName) ? "silver" : "bus";
  if (type === 4) return "ferry";
  return "other";
}

export interface Stop {
  id: string;
  name: string;
}
export interface Vehicle {
  id: string;
  label: string;
  routeId: string;
  latitude: number | null;
  longitude: number | null;
  directionId: number | null;
  status: string;
  stop: Stop | null;
  updatedAt: string | null;
}
export interface ServiceAlert {
  id: string;
  header: string;
  description: string;
  effect: string;
  severity: number | null;
  routeIds: string[];
  routeTypes: number[];
}

export function alertSeverityLevel(severity: number | null) {
  if (
    severity === null ||
    !Number.isFinite(severity) ||
    severity < 0 ||
    severity > 10
  )
    return "unknown";
  if (severity >= 7) return "high";
  if (severity >= 4) return "moderate";
  return "low";
}

export const STATUS_LABELS: Record<string, string> = {
  INCOMING_AT: "Arriving",
  STOPPED_AT: "At station",
  IN_TRANSIT_TO: "In transit",
};
export function hasCoordinates(
  vehicle: Vehicle,
): vehicle is Vehicle & { latitude: number; longitude: number } {
  return (
    vehicle.latitude !== null &&
    vehicle.longitude !== null &&
    Number.isFinite(vehicle.latitude) &&
    Number.isFinite(vehicle.longitude) &&
    Math.abs(vehicle.latitude) <= 90 &&
    Math.abs(vehicle.longitude) <= 180
  );
}
export function filterVehicles(
  vehicles: Vehicle[],
  route: string,
  routes: Route[] = [],
  mode: ServiceSelection = "all",
) {
  const ids = new Set(routes.filter((r) => r.mode === mode).map((r) => r.id));
  return vehicles.filter(
    (v) =>
      (route === "all" || v.routeId === route) &&
      (mode === "all" || ids.has(v.routeId)),
  );
}
export function filterAlerts(
  alerts: ServiceAlert[],
  route: string,
  routes: Route[] = [],
  mode: ServiceSelection = "all",
) {
  if (route === "all" && mode === "all") return alerts;
  const matching = routes.filter(
    (r) =>
      (route === "all" || r.id === route) &&
      (mode === "all" || r.mode === mode),
  );
  const ids = new Set(matching.map((r) => r.id));
  const types = new Set(
    matching.map((r) => r.type).filter((type) => type !== null),
  );
  return alerts.filter(
    (alert) =>
      alert.routeIds.some((id) => ids.has(id) || id === route) ||
      alert.routeTypes.some((type) => types.has(type)),
  );
}
export function countVehicles(routes: Route[], vehicles: Vehicle[]) {
  return routes.map((route) => ({
    name: route.shortName,
    count: vehicles.filter((v) => v.routeId === route.id).length,
    fill: route.color,
  }));
}
