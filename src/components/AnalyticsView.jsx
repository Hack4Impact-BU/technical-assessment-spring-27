import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    Tooltip,
    ResponsiveContainer,
    CartesianGrid,
    Legend,
} from "recharts";

const SUBWAY_LINES = ["Red", "Orange", "Blue", "Green"];

export default function AnalyticsView({ vehicles, alerts }) {
    // Chaos Score from alert severities
    const totalSeverity = alerts.reduce(
        (sum, alert) => sum + (alert.attributes.severity || 1),
        0
    );
    const chaosScore = Math.min(100, Math.round(totalSeverity * 2.5));

    const getChaosStatus = (score) => {
        if (score >= 65) return { label: "Peak MBTA Chaos", color: "#ef4444"};
        if (score >= 30) return { label: "Moderate Delays", color: "#f59e0b"};
        return { label: "Smooth Sailing", color: "#22c55e"};
    };

    const status = getChaosStatus(chaosScore);

    // Build chart array data for lines
    const lineMetrics = SUBWAY_LINES.map((line) => {
        const trainCount = vehicles.filter((v) =>
            v.relationships?.route?.data?.id?.startsWith(line)
        ).length;

        const alertCount = alerts.filter((a) => {
            const matchesEntity = (a.attributes.informed_entity || []).some((e) =>
                e.route?.startsWith(line)
            );
            const matchesHeader = a.attributes.header
                ?.toLowerCase()
                .includes(`${line.toLowerCase()} line`);
            return matchesEntity || matchesHeader;
        }).length;

        return {
            line,
            "Active Trains": trainCount,
            "Active Alerts": alertCount,
        };
    });

return (
    <div style={{ marginTop: "24px", textAlign: "left" }}>
      <h2>Transit Chaos Analytics</h2>

      {/* Chaos Score Banner */}
      <div
        style={{
          backgroundColor: "#1e293b",
          border: `2px solid ${status.color}`,
          borderRadius: "10px",
          padding: "20px",
          marginBottom: "24px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          color: "#f8fafc",
        }}
      >
        <div>
          <p style={{ margin: 0, color: "#94a3b8", fontSize: "14px" }}>
            CURRENT SYSTEM CHAOS INDEX
          </p>
          <h3 style={{ margin: "6px 0", fontSize: "28px", color: status.color }}>
            {chaosScore} / 100 — {status.label}
          </h3>
          <p style={{ margin: 0, fontSize: "14px", color: "#cbd5e1" }}>
            Based on {alerts.length} active subway alerts across{" "}
            {vehicles.length} running trains.
          </p>
        </div>
      </div>

      {/* Recharts Bar Chart */}
      <div
        style={{
          backgroundColor: "#1e293b",
          borderRadius: "10px",
          padding: "20px",
          color: "#f8fafc",
        }}
      >
        <h3 style={{ marginTop: 0 }}>Active Trains vs. Alerts by Line</h3>
        <div style={{ width: "100%", height: 300 }}>
          <ResponsiveContainer>
            <BarChart data={lineMetrics}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis dataKey="line" stroke="#cbd5e1" />
              <YAxis stroke="#cbd5e1" />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#0f172a",
                  borderColor: "#334155",
                  color: "#f8fafc",
                }}
              />
              <Legend />
              <Bar dataKey="Active Trains" fill="#38bdf8" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Active Alerts" fill="#f87171" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};