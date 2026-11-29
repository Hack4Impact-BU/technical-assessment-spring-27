import { useCallback, useEffect, useState, type CSSProperties } from "react";
import { getAlerts, getDowntownPredictions, getVehicles, type Alert, type Prediction, type Vehicle } from "./api/mbta";
import { matchesLine, type LineId } from "./lines";
import Tabs, { type TabId } from "./components/Tabs";
import { chaosScore } from "./chaos";
import LiveMap from "./components/LiveMap";
import FilterBar from "./components/FilterBar";
import AlertsView from "./components/AlertsView";
import AnalyticsView from "./components/AnalyticsView";
import ChaosMeter from "./components/ChaosMeter";
import CommuteView from "./components/CommuteView";



const AUTO_REFRESH_INTERVAL = 15_000;   // 15 seconds

// The five downtown stations where two subway lines meet. Each dot is drawn half in each line's colour.
const LINE_VARS = { Red: "var(--red)", Orange: "var(--orange)", Blue: "var(--blue)", Green: "var(--green)" } as const;
type SubwayLine = keyof typeof LINE_VARS;

const TRANSFER_STATIONS: { name: string; lines: [SubwayLine, SubwayLine] }[] = [
  { name: "Park Street", lines: ["Red", "Green"] },
  { name: "Downtown Crossing", lines: ["Red", "Orange"] },
  { name: "State", lines: ["Orange", "Blue"] },
  { name: "Government Center", lines: ["Blue", "Green"] },
  { name: "Haymarket", lines: ["Orange", "Green"] },
];

function App() {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [line, setLine] = useState<LineId>("All");
  const [search, setSearch] = useState("");
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [tab, setTab] = useState<TabId>("map");
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [predictions, setPredictions] = useState<Prediction[]>([]);


  // A function that fetches and stores fresh data. Used on load, by the button, and by the timer.
  const refresh = useCallback(() => {
    Promise.all([getVehicles(), getAlerts(), getDowntownPredictions()])
      .then(([vehicleData, alertData, predictionData]) => {
        setVehicles(vehicleData);
        setAlerts(alertData);
        setPredictions(predictionData);
        setLastUpdated(new Date());
        setError(null);
      })
      .catch((err: Error) => setError(err.message));
  }, []);

  // Fetch once when the page is opened and loaded onto the browser.
  useEffect(() => {
    refresh();
  }, [refresh]);

  // While auto-refresh is enabled, fetch fresh data on an interval (every 15 seconds).
  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(refresh, AUTO_REFRESH_INTERVAL);
    return () => clearInterval(interval);
  }, [autoRefresh, refresh]);

  // Filter in memory: no additional API calls needed.
  const query = search.trim().toLowerCase();
  const shown = vehicles.filter(
    (v) =>
      matchesLine(v.routeId, line) &&
      (query === "" ||
        v.nextStop.toLowerCase().includes(query) ||
        v.routeName.toLowerCase().includes(query) ||
        v.label.includes(query))
  );

  const chaos = chaosScore(alerts, predictions);

  return (
    <div className="app-shell">
      <div className="route-stripe" aria-hidden="true">
        <span />
        <span />
        <span />
        <span />
      </div>

      <header className="masthead">
        <a className="brand" href="#top" aria-label="MBTA Chaos Meter home">
          <span className="brand-roundel">T</span>
          <span className="brand-lockup">
            <span className="brand-name">CHAOS<span>/</span>METER</span>
            <span className="brand-subtitle">Rapid transit field console</span>
          </span>
        </a>
        <div className="network-status">
          <span className={error ? "pulse-dot pulse-dot--error" : "pulse-dot"} />
          <span>{error ? "Feed interrupted" : lastUpdated ? "Live network feed" : "Connecting to dispatch"}</span>
          <span className="network-time">
            {lastUpdated ? lastUpdated.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "--:--"}
          </span>
        </div>
      </header>

      <main id="top" className="page">
        <section className="hero">
          <div className="hero-copy">
            <p className="eyebrow"><span>Boston, MA</span> / Transit field report</p>
            <h1>How chaotic is the <em>T</em> today?</h1>
            <p className="hero-intro">
              A real-time field guide to Boston’s subway: every train, delay, long wait
              and service disruption, tracked live from the MBTA.
            </p>
            <div className="rail-illustration" aria-hidden="true">
              <svg viewBox="0 0 720 122" role="presentation">
                <g className="rail-car">
                  <path d="M82 74V34c0-10 8-18 18-18h401c16 0 31 7 42 19l38 39H82Z" />
                  <path d="M108 33h71v25h-71zM193 33h71v25h-71zM278 33h71v25h-71zM363 33h71v25h-71zM448 33h49l27 25h-76z" />
                  <path d="M82 74h499v13H82z" className="rail-car-band" />
                  <circle cx="157" cy="88" r="14" />
                  <circle cx="510" cy="88" r="14" />
                  <path d="M96 87H62m533 0h44" />
                </g>
                <g className="rail-track">
                  <path d="M24 105h664M24 116h664" />
                  <path d="M48 101v19m42-19v19m42-19v19m42-19v19m42-19v19m42-19v19m42-19v19m42-19v19m42-19v19m42-19v19m42-19v19m42-19v19m42-19v19m42-19v19m42-19v19m42-19v19m42-19v19" />
                </g>
                <g className="rail-signal">
                  <path d="M659 30v72M645 102h30" />
                  <rect x="643" y="12" width="32" height="48" />
                  <circle cx="659" cy="27" r="6" />
                  <circle cx="659" cy="45" r="6" />
                </g>
              </svg>
              <span>Rapid transit unit / inbound</span>
            </div>
            <div className="hero-meta">
              <span><strong>{vehicles.length || "—"}</strong> active vehicles</span>
              <span><strong>{alerts.length}</strong> service alerts</span>
              <span><strong>15s</strong> refresh cycle</span>
            </div>
          </div>
          <div className="hero-meter">
            {lastUpdated ? (
              <ChaosMeter score={chaos} />
            ) : (
              <div className="meter-loading">
                <span className="loading-track" />
                <p>Calculating network conditions</p>
              </div>
            )}
          </div>
        </section>

        {error && (
          <div className="error-banner" role="alert">
            <span>Data feed notice</span>
            <p>Couldn’t load current MBTA data: {error}</p>
            <button type="button" onClick={refresh}>Try again</button>
          </div>
        )}

        <aside className="network-schematic" aria-label="Downtown transfer stations">
          <div className="schematic-label">
            <span>System reference</span>
            <strong>Downtown transfers</strong>
          </div>
          <div className="schematic-line">
            {TRANSFER_STATIONS.map((s) => (
              <span
                key={s.name}
                className="schematic-station"
                style={{ "--a": LINE_VARS[s.lines[0]], "--b": LINE_VARS[s.lines[1]] } as CSSProperties}
              >
                <i />
                <b>{s.name}</b>
                <small>{s.lines.join(" / ")}</small>
              </span>
            ))}
          </div>
          <div className="schematic-key" aria-hidden="true">
            <span><i className="key-red" /> Red</span>
            <span><i className="key-orange" /> Orange</span>
            <span><i className="key-blue" /> Blue</span>
            <span><i className="key-green" /> Green</span>
          </div>
        </aside>

        <section className="workbench" aria-label="Transit operations">
          <Tabs active={tab} onChange={setTab} />

          {/* key={tab} re-mounts the panel on every tab switch, which replays its fade-in animation */}
          <div className="view-panel" key={tab}>
            {tab === "map" && (
              <>
                <FilterBar
                  line={line}
                  onLineChange={setLine}
                  search={search}
                  onSearchChange={setSearch}
                  autoRefresh={autoRefresh}
                  onAutoRefreshChange={setAutoRefresh}
                  onRefresh={refresh}
                  lastUpdated={lastUpdated}
                  shownCount={shown.length}
                  totalCount={vehicles.length}
                />
                <LiveMap vehicles={shown} />
              </>
            )}

            {tab === "alerts" && <AlertsView alerts={alerts} />}
            {tab === "analytics" && <AnalyticsView vehicles={vehicles} alerts={alerts} predictions={predictions} />}
            {tab === "commute" && <CommuteView />}
          </div>
        </section>
      </main>

      <footer className="footer">
        <span>MBTA Chaos Meter</span>
        <span>Unofficial rider tool / Data via MBTA V3 API</span>
        <span>Boston, Massachusetts</span>
      </footer>
    </div>
  );
}

export default App;
