// AlertsView.tsx: this component displays the active service alerts.

import type { Alert } from "../api/mbta";
import { routeColor } from "../lines";

interface AlertsViewProps {
  alerts: Alert[];
}

// "STATION_ISSUE" -> "Station Issue"
function formatEffect(effect: string): string {
  const words = effect.toLowerCase().replaceAll("_", " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

// this function formats an ISO date string as a short date.
function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString([], { month: "short", day: "numeric" });
}

// this function formats the active period of an alert as a readable string.
function formatActive(alert: Alert): string {
  if (!alert.endsAt) return `Since ${formatDate(alert.startsAt)} · no end date`;
  return `${formatDate(alert.startsAt)} - ${formatDate(alert.endsAt)}`;
}


// this function determines the severity level based on the severity number.
function severityLevel(severity: number): string {
  if (severity >= 7) return "high";
  if (severity >= 4) return "medium";
  return "low";
}

// this component displays the active service alerts in a table, sorted by severity, if there are any active alerts. Otherwise, it displays a message indicating that there are no active alerts, so no table is rendered.
export default function AlertsView({ alerts }: AlertsViewProps) {
  // Copy the alerts array before sorting by severity in descending order: .sort() changes the array in place.
  const sortedAlerts = [...alerts].sort((a, b) => b.severity - a.severity);

  return (
    <section>
      <h2>Service Alerts</h2>
      <p className="status">
        {sortedAlerts.length} active transit alerts, most severe first.
      </p>

      {sortedAlerts.length === 0 ? (
        <p>No active transit alerts. The T is running normally, for now. </p>
      ) : (
        <div className="table-wrap">
          <table className="alerts-table">
            <thead>
              <tr>
                <th>Severity</th>
                <th>Line</th>
                <th>Effect</th>
                <th>Active</th>
              </tr>
            </thead>
            <tbody>
              {sortedAlerts.map((a) => (
                <tr key={a.id}>
                  <td>
                    <span className={`severity severity--${severityLevel(a.severity)}`}>
                      {a.severity}
                    </span>
                  </td>
                  <td>
                    <div className="route-tags">
                      {a.routes.map((r) => (
                        <span key={r} className="route-tag" style={{ background: routeColor(r) }}>
                          {r}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td>{formatEffect(a.effect)}</td>
                  <td className="alert-header">{a.header}</td>
                  <td className="nowrap">{formatActive(a)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}