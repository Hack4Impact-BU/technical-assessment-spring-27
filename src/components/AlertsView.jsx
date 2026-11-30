import { getLineColor } from "../constants/mbta";

export default function AlertsView({ alerts }) {
  return (
    <div style={{ marginTop: "24px", textAlign: "left" }}>
      <h2>Active Service Alerts ({alerts.length})</h2>

      {alerts.length === 0 ? (
        <p>No active service alerts for this selection.</p>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          {alerts.map((alert) => {
            const { header, description, effect, severity } = alert.attributes;

            // Extract unique subway route IDs affected by this alert
            const affectedRoutes = [
              ...new Set(
                (alert.attributes.informed_entity || [])
                  .map((entity) => entity.route)
                  .filter(Boolean)
              ),
            ];

            // Fallback to "Subway" if the alert doesn't specify a route ID
            const displayRoutes =
              affectedRoutes.length > 0 ? affectedRoutes : ["Subway"];

            return (
              <div
                key={alert.id}
                style={{
                  border: "1px solid #334155",
                  borderLeft: `6px solid ${getLineColor(displayRoutes[0])}`,
                  borderRadius: "8px",
                  padding: "14px",
                  backgroundColor: "#1e293b",
                  color: "#f8fafc",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    gap: "8px",
                    flexWrap: "wrap",
                    marginBottom: "8px",
                  }}
                >
                  {displayRoutes.map((route) => (
                    <span
                      key={route}
                      style={{
                        backgroundColor: getLineColor(route),
                        color: "#ffffff",
                        padding: "2px 8px",
                        borderRadius: "999px",
                        fontSize: "12px",
                        fontWeight: "bold",
                      }}
                    >
                      {route}
                    </span>
                  ))}
                  <span style={{ fontSize: "12px", color: "#94a3b8" }}>
                    {effect?.replace(/_/g, " ")} - Severity {severity}/10
                  </span>
                </div>

                <p style={{ fontWeight: "bold", margin: "0 0 6px 0" }}>
                  {header}
                </p>
                {description && (
                  <p style={{ fontSize: "14px", color: "#cbd5e1", margin: 0 }}>
                    {description}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}