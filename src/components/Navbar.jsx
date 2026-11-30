export default function Navbar({
  activeTab,
  setActiveTab,
  onRefresh,
  loading,
  lastUpdated,
  autoRefresh,
  setAutoRefresh,
}) {
  const tabs = [
    { id: "ALL", label: "Dashboard" },
    { id: "MAP", label: "Live Map" },
    { id: "ANALYTICS", label: "Chaos Analytics" },
    { id: "ALERTS", label: "Service Alerts" },
  ];

  return (
    <nav
      style={{
        display: "flex",
        flexWrap: "wrap",
        justifyContent: "space-between",
        alignItems: "center",
        gap: "12px",
        padding: "16px 20px",
        backgroundColor: "#0f172a",
        border: "1px solid #334155",
        borderRadius: "10px",
        marginBottom: "20px",
        color: "#f8fafc",
      }}
    >
      {/* Brand Title */}
      <div style={{ textAlign: "left" }}>
        <h1 style={{ margin: 0, fontSize: "22px" }}>MBTA Chaos Meter</h1>
        <span style={{ fontSize: "12px", color: "#94a3b8" }}>
          {lastUpdated
            ? `Last updated: ${lastUpdated.toLocaleTimeString()}`
            : "Connecting to MBTA V3 API..."}
        </span>
      </div>

      {/* Navigation Tabs */}
      <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
        {tabs.map((tab) => {
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              style={{
                padding: "8px 14px",
                borderRadius: "6px",
                border: "none",
                cursor: "pointer",
                fontWeight: "bold",
                backgroundColor: isSelected ? "#38bdf8" : "#1e293b",
                color: isSelected ? "#0f172a" : "#cbd5e1",
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Live Controls */}
      <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
        <label style={{ fontSize: "13px", cursor: "pointer", display: "flex", alignItems: "center", gap: "6px" }}>
          <input
            type="checkbox"
            checked={autoRefresh}
            onChange={(e) => setAutoRefresh(e.target.checked)}
          />
          Auto-refresh (30s)
        </label>

        <button
          onClick={onRefresh}
          disabled={loading}
          style={{
            padding: "8px 14px",
            borderRadius: "6px",
            border: "none",
            cursor: loading ? "not-allowed" : "pointer",
            fontWeight: "bold",
            backgroundColor: "#22c55e",
            color: "#0f172a",
            opacity: loading ? 0.6 : 1,
          }}
        >
          {loading ? "Refreshing..." : "Refresh Now"}
        </button>
      </div>
    </nav>
  );
}