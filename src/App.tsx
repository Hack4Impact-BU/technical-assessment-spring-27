"use client";

import { useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import {
  Activity,
  ArrowUpRight,
  Bookmark,
  ChevronDown,
  ChevronRight,
  Clock3,
  ExternalLink,
  Map,
  RefreshCw,
  TriangleAlert,
} from "lucide-react";
import { useLiveData } from "./data/useLiveData";
import { useRouteShapes } from "./data/useRouteShapes";
import { PRECOMPUTED_ROUTE_IDS } from "./data/shapes";
import {
  filterAlerts,
  filterVehicles,
  hasCoordinates,
  alertSeverityLevel,
  DEFAULT_SUBWAY_ROUTES,
  SERVICE_MODES,
  STATUS_LABELS,
  type Route,
  type ServiceSelection,
  type ServiceAlert,
} from "./data/types";
import { timeLabel } from "./format";
import CommuteView from "./components/CommuteView";
const VehicleMap = dynamic(() => import("./components/VehicleMap"), {
  ssr: false,
  loading: () => <div className="empty-state">Loading map…</div>,
});
const VehicleChart = dynamic(() => import("./components/VehicleChart"), {
  ssr: false,
  loading: () => <div className="empty-state">Loading chart…</div>,
});

type DashboardView = "map" | "alerts" | "commute";
const VIEW_EVENT = "dashboard-view-change";
function currentView(): DashboardView {
  const view = new URLSearchParams(window.location.search).get("view");
  return view === "alerts" || view === "commute" ? view : "map";
}
function subscribeToView(update: () => void) {
  window.addEventListener("popstate", update);
  window.addEventListener(VIEW_EVENT, update);
  return () => {
    window.removeEventListener("popstate", update);
    window.removeEventListener(VIEW_EVENT, update);
  };
}
function setView(view: DashboardView) {
  if (currentView() === view) return;
  const url = new URL(window.location.href);
  if (view === "map") url.searchParams.delete("view");
  else url.searchParams.set("view", view);
  window.history.pushState(null, "", url);
  window.dispatchEvent(new Event(VIEW_EVENT));
}

function RouteDot({ route }: { route?: Route }) {
  return (
    <span
      className="route-dot"
      style={{ background: route?.color ?? "#97a59c" }}
    />
  );
}
function AlertCard({
  alert,
  routes,
}: {
  alert: ServiceAlert;
  routes: Route[];
}) {
  return (
    <details className="alert-card">
      <summary>
        <div className="alert-meta">
          <span
            className={`effect effect--${alertSeverityLevel(alert.severity)}`}
            aria-label={`${alert.effect}, ${alertSeverityLevel(alert.severity) === "unknown" ? "severity unavailable" : `MBTA severity ${alert.severity} out of 10`}`}
          >
            {alert.effect}
          </span>
          <span>
            {[
              ...alert.routeIds.map(
                (id) => routes.find((r) => r.id === id)?.shortName ?? id,
              ),
              ...alert.routeTypes.map(
                (type) =>
                  ({
                    0: "Light rail",
                    1: "Subway",
                    2: "Commuter Rail",
                    3: "Bus / Silver Line",
                    4: "Ferry",
                  })[type] ?? "Service-wide",
              ),
            ]
              .slice(0, 4)
              .join(" · ") || "MBTA service"}
          </span>
        </div>
        <div className="alert-title">
          {alert.header}
          <ChevronRight size={16} />
        </div>
      </summary>
      <p>{alert.description || "No additional details provided by MBTA."}</p>
    </details>
  );
}
function FeedNotice({
  name,
  error,
  updatedAt,
}: {
  name: string;
  error: string | null;
  updatedAt: number | null;
}) {
  if (!error) return null;
  return (
    <div className="feed-notice" role="status">
      <TriangleAlert size={16} />
      <span>
        <strong>
          {name}: {updatedAt ? "showing stale data" : "data unavailable"}.
        </strong>{" "}
        {error}
        {updatedAt && ` Last success: ${timeLabel(updatedAt)}.`}
      </span>
    </div>
  );
}
export default function App() {
  const [auto, setAuto] = useState(true);
  const tab = useSyncExternalStore(
    subscribeToView,
    currentView,
    () => "map" as const,
  );
  const [mode, setMode] = useState<ServiceSelection>("all");
  const [subwayExpanded, setSubwayExpanded] = useState(false);
  const [routeId, setRouteId] = useState("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [vehicleLimit, setVehicleLimit] = useState(40);
  const [showRoutes, setShowRoutes] = useState(true);
  const [showVehicles, setShowVehicles] = useState(true);
  const { routes, vehicles, alerts, refresh } = useLiveData(auto);
  const activeRouteIds = new Set(
    vehicles.data.map((vehicle) => vehicle.routeId),
  );
  const availableRoutes = routes.data.filter(
    (route) => route.listed || activeRouteIds.has(route.id),
  );
  const modeRoutes = availableRoutes.filter((route) => route.mode === mode);
  const knownRouteIds = new Set(availableRoutes.map((route) => route.id));
  const shapeRoutes =
    routeId !== "all"
      ? [routeId]
      : mode === "all"
        ? [
            ...new Set([
              ...DEFAULT_SUBWAY_ROUTES,
              ...(routes.updatedAt
                ? availableRoutes.map((route) => route.id)
                : PRECOMPUTED_ROUTE_IDS),
              ...[...activeRouteIds]
                .filter((id) => !knownRouteIds.has(id))
                .sort(),
            ]),
          ]
        : mode === "subway"
          ? [
              ...new Set([
                ...DEFAULT_SUBWAY_ROUTES,
                ...modeRoutes.map((r) => r.id),
              ]),
            ]
          : modeRoutes.map((route) => route.id);
  const routeShapes = useRouteShapes(
    showRoutes && tab === "map",
    shapeRoutes,
    mode !== "all" && !(mode === "bus" && routeId === "all"),
  );
  const filteredVehicles = filterVehicles(
    vehicles.data,
    routeId,
    routes.data,
    mode,
  );
  const filteredAlerts = filterAlerts(alerts.data, routeId, routes.data, mode);
  const loading = vehicles.loading || alerts.loading || routes.loading;
  const mapVehicles = filteredVehicles.filter(hasCoordinates);
  const changeRoute = (id: string) => {
    setRouteId(id);
    setSelectedId(null);
    setVehicleLimit(40);
  };
  const changeMode = (selection: ServiceSelection) => {
    setMode(selection);
    setSubwayExpanded(selection === "subway");
    changeRoute("all");
  };
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to dashboard
      </a>
      <div className="app-shell">
        <header className="topbar">
          <a href="#" className="brand" aria-label="Chaos Meter home">
            Chaos Meter
          </a>
          <a
            className="source-link"
            href="https://www.mbta.com/"
            target="_blank"
            rel="noreferrer"
          >
            MBTA <ArrowUpRight size={15} />
          </a>
        </header>
        <main id="main">
          <section className="hero">
            <h1>Boston Transit Chaos Meter</h1>
          </section>
          <div className="workspace-toolbar">
            <nav aria-label="Dashboard views">
              <button
                className={tab === "map" ? "nav-tab active" : "nav-tab"}
                aria-current={tab === "map" ? "page" : undefined}
                onClick={() => setView("map")}
              >
                <Map size={16} /> Live map
              </button>
              <button
                className={tab === "alerts" ? "nav-tab active" : "nav-tab"}
                aria-current={tab === "alerts" ? "page" : undefined}
                onClick={() => setView("alerts")}
              >
                <TriangleAlert size={16} /> Service alerts{" "}
                <span className="tab-count">
                  {alerts.updatedAt ? filteredAlerts.length : "—"}
                </span>
              </button>
              <button
                className={tab === "commute" ? "nav-tab active" : "nav-tab"}
                aria-current={tab === "commute" ? "page" : undefined}
                onClick={() => setView("commute")}
              >
                <Bookmark size={16} /> My Commute
              </button>
            </nav>
            <div className="refresh-controls">
              <label className="auto-control">
                <input
                  type="checkbox"
                  checked={auto}
                  onChange={(e) => setAuto(e.target.checked)}
                />
                <span className="switch" />
                Auto-refresh
              </label>
              {tab !== "commute" && (
                <button
                  className="refresh-button"
                  onClick={refresh}
                  disabled={loading}
                >
                  <RefreshCw size={15} className={loading ? "spinning" : ""} />
                  <span>{loading ? "Refreshing" : "Refresh"}</span>
                </button>
              )}
            </div>
          </div>
          {tab !== "commute" && (
            <div className="filter-row">
              <div className="filter-top">
                <span className="filter-label">Showing</span>
                <div
                  className="line-filters"
                  role="group"
                  aria-label="Filter by service"
                >
                  <button
                    className={
                      mode === "all" ? "line-chip selected" : "line-chip"
                    }
                    onClick={() => changeMode("all")}
                    aria-pressed={mode === "all"}
                    aria-label="Show all services"
                  >
                    <span
                      className="route-dot route-dot-all"
                      aria-hidden="true"
                    />
                    All
                  </button>
                  {SERVICE_MODES.filter(
                    (service) =>
                      service.id !== "other" ||
                      availableRoutes.some((route) => route.mode === "other"),
                  ).map((service) => (
                    <button
                      key={service.id}
                      className={
                        mode === service.id ? "line-chip selected" : "line-chip"
                      }
                      onClick={() => {
                        if (service.id === "subway" && mode === "subway") {
                          setSubwayExpanded((expanded) => !expanded);
                        } else {
                          changeMode(service.id);
                        }
                      }}
                      aria-pressed={mode === service.id}
                      aria-label={`Show ${service.label}`}
                      aria-expanded={
                        service.id === "subway"
                          ? mode === "subway" && subwayExpanded
                          : undefined
                      }
                      aria-controls={
                        service.id === "subway" &&
                        mode === "subway" &&
                        subwayExpanded
                          ? "subway-lines"
                          : undefined
                      }
                    >
                      <span
                        className="route-dot"
                        style={{ background: service.color }}
                      />
                      {service.label}
                      {service.id === "subway" && (
                        <ChevronDown
                          size={14}
                          aria-hidden="true"
                          className={
                            mode === "subway" && subwayExpanded
                              ? "subway-chevron expanded"
                              : "subway-chevron"
                          }
                        />
                      )}
                    </button>
                  ))}
                </div>
                {mode !== "all" && mode !== "subway" && (
                  <select
                    className="route-select"
                    aria-label={`Filter ${SERVICE_MODES.find((service) => service.id === mode)?.label} by route`}
                    value={routeId}
                    onChange={(event) => changeRoute(event.target.value)}
                  >
                    <option value="all">All routes</option>
                    {modeRoutes.map((route) => (
                      <option key={route.id} value={route.id}>
                        {route.shortName === route.name
                          ? route.name
                          : `${route.shortName} · ${route.name}`}
                      </option>
                    ))}
                  </select>
                )}
                <span className="updated">
                  <Clock3 size={12} />
                  {vehicles.updatedAt
                    ? `Updated ${timeLabel(vehicles.updatedAt)}`
                    : "Waiting for first update"}
                </span>
              </div>
              {mode === "subway" && subwayExpanded && (
                <div
                  id="subway-lines"
                  className="line-filters subway-lines"
                  role="group"
                  aria-label="Filter by subway route"
                >
                  <button
                    className={
                      routeId === "all" ? "line-chip selected" : "line-chip"
                    }
                    onClick={() => changeRoute("all")}
                    aria-pressed={routeId === "all"}
                    aria-label="Show all subway lines"
                  >
                    <span
                      className="route-dot route-dot-all"
                      aria-hidden="true"
                    />
                    All
                  </button>
                  {modeRoutes.map((route) => (
                    <button
                      key={route.id}
                      className={
                        routeId === route.id
                          ? "line-chip selected"
                          : "line-chip"
                      }
                      onClick={() =>
                        changeRoute(routeId === route.id ? "all" : route.id)
                      }
                      aria-pressed={routeId === route.id}
                      aria-label={`Filter by ${route.name}`}
                    >
                      <RouteDot route={route} />
                      {route.shortName}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          <FeedNotice name="Routes" {...routes} />
          <FeedNotice name="Vehicles" {...vehicles} />
          <FeedNotice name="Alerts" {...alerts} />
          {tab === "commute" ? (
            <CommuteView routes={routes.data} auto={auto} />
          ) : (
            <div className="dashboard-grid">
              <div className="main-column">
                {tab === "map" ? (
                  <section className="panel map-panel" aria-label="Live map">
                    <div className="map-wrap">
                      <VehicleMap
                        vehicles={filteredVehicles}
                        routes={routes.data}
                        selectedId={selectedId}
                        shapes={routeShapes.shapes}
                        showVehicles={showVehicles}
                      />
                      {(!vehicles.updatedAt || !mapVehicles.length) && (
                        <div className="map-message" role="status">
                          {vehicles.loading
                            ? "Locating vehicles across Boston…"
                            : vehicles.error && !vehicles.updatedAt
                              ? "Waiting for vehicle data. The map is still available."
                              : "No vehicle locations reported for this selection."}
                        </div>
                      )}
                    </div>
                    <div className="map-bottom">
                      <span>Scroll or pinch to zoom · use + / −</span>
                      <div className="map-layer-toggles">
                        <label className="map-layer-toggle">
                          <input
                            type="checkbox"
                            checked={showRoutes}
                            onChange={(event) =>
                              setShowRoutes(event.target.checked)
                            }
                          />
                          Route lines
                        </label>
                        <label className="map-layer-toggle">
                          <input
                            type="checkbox"
                            checked={showVehicles}
                            onChange={(event) =>
                              setShowVehicles(event.target.checked)
                            }
                          />
                          Vehicles
                        </label>
                      </div>
                    </div>
                    {showRoutes && routeShapes.error && (
                      <div className="route-lines-error" role="status">
                        {routeShapes.error}{" "}
                        <button onClick={routeShapes.retry}>Try again</button>
                      </div>
                    )}
                  </section>
                ) : (
                  <section className="panel alerts-panel">
                    <div className="panel-header">
                      <div>
                        <h2>Alerts</h2>
                      </div>
                      <TriangleAlert size={20} className="amber" />
                    </div>
                    {filteredAlerts.length ? (
                      filteredAlerts.map((a) => (
                        <AlertCard key={a.id} alert={a} routes={routes.data} />
                      ))
                    ) : (
                      <div className="empty-state">
                        <Activity size={28} />
                        <h3>
                          {alerts.loading
                            ? "Checking the network…"
                            : alerts.error && !alerts.updatedAt
                              ? "Alerts are unavailable"
                              : "No active service alerts"}
                        </h3>
                        <p>
                          {alerts.error && !alerts.updatedAt
                            ? "Try refreshing when the feed is available."
                            : "No current advisories reported for this selection."}
                        </p>
                      </div>
                    )}
                  </section>
                )}
                <section className="panel vehicle-panel">
                  <div className="panel-header">
                    <div>
                      <h2>On the move</h2>
                    </div>
                    <span className="subtle">
                      {vehicles.updatedAt
                        ? `${filteredVehicles.length} ${filteredVehicles.length === 1 ? "vehicle" : "vehicles"}`
                        : "Awaiting data"}
                    </span>
                  </div>
                  <div className="vehicle-list">
                    {filteredVehicles.length ? (
                      filteredVehicles.slice(0, vehicleLimit).map((v) => {
                        const r = routes.data.find((r) => r.id === v.routeId);
                        return (
                          <button
                            key={v.id}
                            className={`vehicle-row ${selectedId === v.id ? "selected" : ""}`}
                            onClick={() => {
                              setSelectedId(v.id);
                              setShowVehicles(true);
                              setView("map");
                            }}
                            aria-label={`View vehicle ${v.label} on ${r?.name ?? v.routeId}`}
                          >
                            <span className="vehicle-route">
                              <RouteDot route={r} />
                              {r?.shortName ?? v.routeId}
                              <small>#{v.label}</small>
                            </span>
                            <span className="vehicle-stop">
                              <span>
                                {v.status === "STOPPED_AT" ? "At" : "Next"} ·{" "}
                                {v.stop?.name ?? "Stop unavailable"}
                              </span>
                              <small>
                                {v.directionId !== null
                                  ? (r?.destinations[v.directionId] ??
                                    "Direction unavailable")
                                  : "Direction unavailable"}{" "}
                                · {timeLabel(v.updatedAt)}
                              </small>
                            </span>
                            <span className="vehicle-status">
                              {STATUS_LABELS[v.status] ?? "Status unavailable"}
                              {!hasCoordinates(v) && (
                                <small>Location unavailable</small>
                              )}
                              <ArrowUpRight size={14} />
                            </span>
                          </button>
                        );
                      })
                    ) : (
                      <div className="empty-state small">
                        {vehicles.loading
                          ? "Waiting for live vehicles…"
                          : vehicles.error && !vehicles.updatedAt
                            ? "Vehicle feed unavailable. Please try again shortly."
                            : "No vehicles reported. Service may be limited or finished for the night."}
                      </div>
                    )}
                  </div>
                  {filteredVehicles.length > vehicleLimit && (
                    <button
                      className="panel-link"
                      onClick={() => setVehicleLimit((limit) => limit + 40)}
                    >
                      Show more vehicles
                    </button>
                  )}
                </section>
              </div>
              <aside className="side-column">
                <section className="panel chart-panel">
                  <div className="panel-header">
                    <div>
                      <h2>
                        {mode === "subway" || mode === "commuter"
                          ? "Trains on the tracks"
                          : "Vehicles in service"}
                      </h2>
                    </div>
                    <Activity size={19} />
                  </div>
                  {routes.updatedAt && vehicles.updatedAt ? (
                    <VehicleChart
                      routes={routes.data}
                      vehicles={filteredVehicles}
                      mode={mode}
                      routeId={routeId}
                    />
                  ) : (
                    <div className="empty-state">
                      {routes.error || vehicles.error
                        ? "Chart will return when route and vehicle data are available."
                        : "Collecting the latest vehicle counts…"}
                    </div>
                  )}
                </section>
                <section className="panel alert-preview">
                  <div className="panel-header">
                    <div>
                      <h2>Service watch</h2>
                    </div>
                    <TriangleAlert size={19} className="amber" />
                  </div>
                  {filteredAlerts.slice(0, 2).map((a) => (
                    <AlertCard key={a.id} alert={a} routes={routes.data} />
                  ))}
                  {!filteredAlerts.length && (
                    <p className="preview-empty">
                      {alerts.loading
                        ? "Checking for advisories…"
                        : alerts.error && !alerts.updatedAt
                          ? "Service alerts are temporarily unavailable."
                          : "No active advisories for this selection."}
                    </p>
                  )}
                  <button
                    className="panel-link"
                    onClick={() => setView("alerts")}
                  >
                    View all service alerts <ArrowUpRight size={16} />
                  </button>
                </section>
                <section className="field-note">
                  <h3>Real data. Real Boston.</h3>
                  <p>
                    Our chaos meter counts current service alerts. A quiet feed
                    doesn’t guarantee a perfect commute, but a little heads-up
                    goes a long way.
                  </p>
                  <a
                    href="https://www.mbta.com/alerts"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Check official MBTA alerts <ExternalLink size={13} />
                  </a>
                </section>
              </aside>
            </div>
          )}
        </main>
      </div>
    </>
  );
}
