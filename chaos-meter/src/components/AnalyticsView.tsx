// AnalyticsView.tsx: this component displays analytics for each line, including vehicle and alert data.
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Alert, Vehicle } from "../api/mbta";
import { routeColor } from "../lines";

interface AnalyticsViewProps {
  vehicles: Vehicle[];
  alerts: Alert[];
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

export default function AnalyticsView({ vehicles, alerts }: AnalyticsViewProps) {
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

      <h3>Active vehicles per line</h3>
      <div className="chart-box">
        <ResponsiveContainer width="100%" height={340}>
          <BarChart data={data} layout="vertical" margin={{ top: 8, right: 32, left: 8, bottom: 8}}>   // layout="vertical" makes the bars horizontal, with the labels down the left side. Eight vertical bars labelled "Mattapan" and "Green B" would overlap on a phone screen. Sideways labels have room to stay readable.
            <CartesianGrid strokeDasharray="3 3" horizontal={false} />
            <XAxis type="number" allowDecimals={false} />
            <YAxis type="category" dataKey="label" width={80} />
            <Tooltip />
            <Bar dataKey="vehicles" name="Vehicles" radius={[0, 4, 4, 0]} label={{ position: "right" }}>     // position: "right" prints each count at the end of its bar. Tooltips only work with a mouse, so this makes the numbers readable on phones.
              {data.map((d) => (
                <Cell key={d.id} fill={routeColor(d.id)} />     // sets the color of each bar individually. Without it, every bar would be the same color.
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

