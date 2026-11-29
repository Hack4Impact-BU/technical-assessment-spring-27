// AnalyticsView.tsx: this component displays analytics for each line, including vehicle and alert data.
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Alert, Vehicle, Prediction } from "../api/mbta";
import { routeColor } from "../lines";
import { SEVERITY_LEVELS, severityLevel } from "../severity";

interface AnalyticsViewProps {
  vehicles: Vehicle[];
  alerts: Alert[];
  predictions: Prediction[];
}

// Fixed order, so the chart doesn't reshuffle on every refresh
const ROUTES = [
  { id: "Red", label: "Red" },
  { id: "Mattapan", label: "Mattapan" },
  { id: "Orange", label: "Orange" },
  { id: "Blue", label: "Blue" },
  { id: "Green-B", label: "Green B" },
  { id: "Green-C", label: "Green C" },
  { id: "Green-D", label: "Green D" },
  { id: "Green-E", label: "Green E" },
];

const HEADWAY_LINES = ["Red", "Orange", "Blue", "Green"];

// Green-B, Green-C... all share the same downtown track, so treat them as one line
function lineOf(routeId: string): string {
  return routeId.startsWith("Green") ? "Green" : routeId;
}

function headwaysByLine(predictions: Prediction[]) {
  // Step 1: Group arrival times by line + platform + direction
  const groups = new Map<string, number[]>();
  for (const p of predictions) {
    const key = `${lineOf(p.routeId)}|${p.stopId}|${p.directionId}`;
    const times = groups.get(key) ?? [];
    times.push(p.time);
    groups.set(key, times);
  }

  // Step 2: Within each group, the gap between one train and the next is the headway
  const gapsByLine = new Map<string, number[]>();
  for (const [key, times] of groups) {
    const line = key.split("|")[0];
    times.sort((a, b) => a - b);
    for (let i = 1; i < times.length; i++) {
      const minutes = (times[i] - times[i - 1]) / 60_000;
      const gaps = gapsByLine.get(line) ?? [];
      gaps.push(minutes);
      gapsByLine.set(line, gaps);
    }
  }

  // Step 3: Find the average and longest gap for each line, rounded to one decimal
  const round = (n: number) => Math.round(n * 10) / 10;
  return HEADWAY_LINES.map((line) => {
    const gaps = gapsByLine.get(line) ?? [];
    return {
      line,
      average: gaps.length
        ? round(gaps.reduce((sum, g) => sum + g, 0) / gaps.length)
        : 0,
      longest: gaps.length ? round(Math.max(...gaps)) : 0,
    };
  });
}

export default function AnalyticsView({
  vehicles,
  alerts,
  predictions,
}: AnalyticsViewProps) {
  // Count vehicles per route, e.g. { "Red" -> 18, "Orange" -> 12, ... }
  const vehicleCounts = new Map<string, number>();
  for (const v of vehicles) {
    vehicleCounts.set(v.routeId, (vehicleCounts.get(v.routeId) ?? 0) + 1);
  }

  const data = ROUTES.map((r) => ({
    id: r.id,
    label: r.label,
    vehicles: vehicleCounts.get(r.id) ?? 0,
  }));

  // Alerts per severity level (empty levels left out, so the donut has no zero slices)
  const severityData = SEVERITY_LEVELS.map((level) => ({
    name: level.label,
    color: level.color,
    value: alerts.filter((a) => severityLevel(a.severity) === level.id).length,
  })).filter((d) => d.value > 0);

  // Minutes between trains downtown
  const headways = headwaysByLine(predictions);
  const hasHeadways = headways.some((h) => h.average > 0);

  const stopped = vehicles.filter((v) => v.status === "STOPPED_AT").length;
  const severe = alerts.filter((a) => a.severity >= 7).length;

  return (
    <section>
      <h2>Line Analytics</h2>

      <div className="stat-cards">
        <div className="stat-card">
          <span className="stat-value">{vehicles.length}</span>
          <span className="stat-label"> trains running</span>
        </div>
        <div className="stat-card">
          <span className="stat-value">{stopped}</span>
          <span className="stat-label"> stopped at a station</span>
        </div>
        <div className="stat-card">
          <span className="stat-value">{severe}</span>
          <span className="stat-label"> severe alerts (7+)</span>
        </div>
      </div>

      <div className="chart-grid">
        <div className="chart-panel chart-panel--wide">
          <h3>Active vehicles per line</h3>
          <ResponsiveContainer width="100%" height={340}>
            <BarChart
              data={data}
              layout="vertical"
              margin={{ top: 8, right: 32, left: 8, bottom: 8 }}
            >
              {" "}
              {/* layout="vertical" makes the bars horizontal, with the labels
              down the left side. Eight vertical bars labelled "Mattapan" and
              "Green B" would overlap on a phone screen. Sideways labels have
              room to stay readable. */}
              <CartesianGrid strokeDasharray="3 3" horizontal={false} />
              <XAxis type="number" allowDecimals={false} />
              <YAxis type="category" dataKey="label" width={80} />
              <Tooltip />
              <Bar
                dataKey="vehicles"
                name="Vehicles"
                radius={[0, 4, 4, 0]}
                label={{ position: "right" }}
              >
                {" "}
                {/* position: "right" prints each count at the end of its bar.
                Tooltips only work with a mouse, so this makes the numbers
                readable on phones. */}
                {data.map((d) => (
                  <Cell key={d.id} fill={routeColor(d.id)} /> // sets the color of each bar individually. Without it, every bar would be the same color.
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="chart-panel">
          <h3>Active alerts by severity</h3>
          {severityData.length === 0 ? (
            <p className="status">No active alerts right now.</p>
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie
                  data={severityData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius="55%"
                  outerRadius="80%"
                  paddingAngle={2}
                  label
                >
                  {severityData.map((d) => (
                    <Cell key={d.name} fill={d.color} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="chart-panel">
          <h3>Minutes between trains downtown</h3>
          <p className="status">
            Upcoming gaps at Park St, Downtown Crossing, and Government Center
          </p>
          {!hasHeadways ? (
            <p className="status">
              No upcoming trains predicted. Service may have ended for the
              night.
            </p>
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart
                data={headways}
                margin={{ top: 20, right: 8, left: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="line" />
                <YAxis unit=" min" allowDecimals={false} width={56} />
                <Tooltip />
                <Legend />
                <Bar
                  dataKey="average"
                  name="Average gap"
                  fill="#010209"
                  radius={[4, 4, 0, 0]}
                  label={{ position: "top" }}
                >
                  {headways.map((h) => (
                    <Cell key={h.line} fill={routeColor(h.line)} />
                  ))}
                </Bar>
                <Bar
                  dataKey="longest"
                  name="Longest gap"
                  fill="#010209"
                  fillOpacity={0.4}
                  radius={[4, 4, 0, 0]}
                  label={{ position: "top" }}
                >
                  {headways.map((h) => (
                    <Cell
                      key={h.line}
                      fill={routeColor(h.line)}
                      fillOpacity={0.4}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </section>
  );
}
