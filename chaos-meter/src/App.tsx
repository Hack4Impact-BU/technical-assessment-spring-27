import { useCallback, useEffect, useState } from "react";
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
    <main>
      <h1>Chaos Meter</h1>
      {error && <p>Couldn't load vehicle data: {error}</p>}
      {lastUpdated && <ChaosMeter score={chaos} />}

      <Tabs active={tab} onChange={setTab} />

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
      
    </main>
  );
}

export default App;