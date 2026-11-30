import { useState, useEffect } from "react";
import Navbar from "./components/Navbar";
import MapView from "./components/MapView";
import AnalyticsView from "./components/AnalyticsView";
import AlertsView from "./components/AlertsView";
import { MBTA_BASE_URL, MBTA_API_KEY, getLineColor } from "./constants/mbta";

const LINE_FILTERS = ["ALL", "Red", "Orange", "Blue", "Green"];

export default function App() {
  const [vehicles, setVehicles] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedLine, setSelectedLine] = useState("ALL");
  const [activeTab, setActiveTab] = useState("ALL");
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(null);

  async function fetchTransitData() {
    setLoading(true);
    setError(null);

    try {
      const headers = MBTA_API_KEY ? { "x-api-key": MBTA_API_KEY } : {};
      const [vehiclesRes, alertsRes] = await Promise.all([
        fetch(`${MBTA_BASE_URL}/vehicles?filter[route_type]=0,1`, { headers }),
        fetch(
          `${MBTA_BASE_URL}/alerts?filter[route_type]=0,1&filter[activity]=BOARD,EXIT,RIDE`,
          { headers }
        ),
      ]);

      if (!vehiclesRes.ok || !alertsRes.ok) {
        throw new Error("Could not reach the MBTA API.");
      }

      const vehiclesJson = await vehiclesRes.json();
      const alertsJson = await alertsRes.json();
      setVehicles(vehiclesJson.data || []);
      setAlerts(alertsJson.data || []);
      setLastUpdated(new Date());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  // Initial fetch on page load
  useEffect(() => {
    fetchTransitData();
  }, []);

  // Auto-refresh every 30 seconds when enabled
  useEffect(() => {
    if (!autoRefresh) return;

    const intervalId = setInterval(() => {
      fetchTransitData();
    }, 30000);

    return () => clearInterval(intervalId);
  }, [autoRefresh]);

  const filteredVehicles =
    selectedLine === "ALL"
      ? vehicles
      : vehicles.filter((train) =>
          train.relationships?.route?.data?.id?.startsWith(selectedLine)
        );

  const filteredAlerts =
    selectedLine === "ALL"
      ? alerts
      : alerts.filter((alert) => {
          const matchesEntity = (alert.attributes.informed_entity || []).some(
            (entity) => entity.route?.startsWith(selectedLine)
          );
          const matchesHeader = alert.attributes.header
            ?.toLowerCase()
            .includes(`${selectedLine.toLowerCase()} line`);
          return matchesEntity || matchesHeader;
        });

  return (
    <div style={{ maxWidth: "1100px", margin: "0 auto", padding: "24px", fontFamily: "sans-serif" }}>
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onRefresh={fetchTransitData}
        loading={loading}
        lastUpdated={lastUpdated}
        autoRefresh={autoRefresh}
        setAutoRefresh={setAutoRefresh}
      />

      {/* Line Filter Bar */}
      <div
        style={{
          display: "flex",
          gap: "8px",
          justifyContent: "center",
          flexWrap: "wrap",
          marginBottom: "20px",
        }}
      >
        {LINE_FILTERS.map((line) => {
          const isActive = selectedLine === line;
          return (
            <button
              key={line}
              onClick={() => setSelectedLine(line)}
              style={{
                padding: "8px 16px",
                borderRadius: "6px",
                border: "none",
                cursor: "pointer",
                fontWeight: "bold",
                backgroundColor: line === "ALL" ? "#334155" : getLineColor(line),
                color: "#ffffff",
                opacity: isActive ? 1 : 0.55,
                outline: isActive ? "2px solid #ffffff" : "none",
              }}
            >
              {line === "ALL" ? "All Lines" : `${line} Line`}
            </button>
          );
        })}
      </div>

      {error && (
        <p style={{ color: "#f87171", backgroundColor: "#450a0a", padding: "12px", borderRadius: "8px" }}>
          Error: {error}
        </p>
      )}

      {(activeTab === "ALL" || activeTab === "ANALYTICS") && (
        <AnalyticsView vehicles={vehicles} alerts={alerts} />
      )}

      {(activeTab === "ALL" || activeTab === "MAP") && (
        <div style={{ marginTop: "24px" }}>
          <MapView vehicles={filteredVehicles} />
        </div>
      )}

      {(activeTab === "ALL" || activeTab === "ALERTS") && (
        <AlertsView alerts={filteredAlerts} />
      )}
    </div>
  );
}