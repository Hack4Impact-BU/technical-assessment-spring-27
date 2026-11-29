// AlertsView.tsx: this component displays the active service alerts.

import type { Alert } from "../api/mbta";
import { routeColor } from "../lines";
import { severityLevel } from "../severity";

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

// this component displays the active service alerts in a table, sorted by severity, if there are any active alerts. Otherwise, it displays a message indicating that there are no active alerts, so no table is rendered.
export default function AlertsView({ alerts }: AlertsViewProps) {
  // Copy the alerts array before sorting by severity in descending order: .sort() changes the array in place.
  const sortedAlerts = [...alerts].sort((a, b) => b.severity - a.severity);

  return (
    <section className="content-section">
      <div className="section-heading">
        <div>
          <span className="section-kicker">System bulletin</span>
          <h2>Service alerts</h2>
        </div>
        <p><strong>{sortedAlerts.length}</strong> active notices<br />ranked by severity</p>
      </div>

      {/* Decorative signal mast and summary line */}
      <div className="signal-bulletin">
        <div className="signal-mast" aria-hidden="true">
          <span className="signal-lamp signal-lamp--stop" />
          <span className="signal-lamp signal-lamp--caution" />
          <span className="signal-lamp signal-lamp--clear" />
          <i />
        </div>
        <div className="signal-copy">
          <span>Signal control / active notices</span>
          <strong>{sortedAlerts.length === 0 ? "All lines operating normally" : `${sortedAlerts.length} notices need rider attention`}</strong>
        </div>
        <div className="track-status" aria-hidden="true">
          <span><i /> Track 01</span>
          <span><i /> Track 02</span>
          <b>Dispatch live</b>
        </div>
      </div>

      {sortedAlerts.length === 0 ? (
        <div className="empty-state"><span>Clear</span><p>No active transit alerts. The T is running normally, for now.</p></div>
      ) : (
        <div className="table-wrap">
          <table className="alerts-table">
            <thead>
              <tr>
                <th>Severity</th>
                <th>Line</th>
                <th>Effect</th>
                <th>Service notice</th>
                <th>Active</th>
              </tr>
            </thead>
            <tbody>
              {sortedAlerts.map((a) => (
                <tr key={a.id}>
                  {/* data-label is shown as each field's label when the table turns into cards on phones */}
                  <td data-label="Severity">
                    <span className={`severity severity--${severityLevel(a.severity)}`}>
                      {a.severity}
                    </span>
                  </td>
                  <td data-label="Line">
                    <div className="route-tags">
                      {a.routes.map((r) => (
                        <span key={r} className="route-tag" style={{ background: routeColor(r) }}>
                          {r}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td data-label="Effect">{formatEffect(a.effect)}</td>
                  <td data-label="Notice" className="alert-header">{a.header}</td>
                  <td data-label="Active" className="nowrap">{formatActive(a)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
