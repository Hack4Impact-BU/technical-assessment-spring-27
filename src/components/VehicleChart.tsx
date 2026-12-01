import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  countVehicles,
  SERVICE_MODES,
  type Route,
  type ServiceSelection,
  type Vehicle,
} from "../data/types";
export default function VehicleChart({
  routes,
  vehicles,
  mode,
  routeId,
}: {
  routes: Route[];
  vehicles: Vehicle[];
  mode: ServiceSelection;
  routeId: string;
}) {
  const routesById = new Map(routes.map((route) => [route.id, route]));
  const modeCounts = SERVICE_MODES.map((service) => ({
    name: service.label,
    count: vehicles.filter(
      (vehicle) =>
        (routesById.get(vehicle.routeId)?.mode ?? "other") === service.id,
    ).length,
    fill: service.color,
  })).filter((item) => item.name !== "Other" || item.count > 0);
  const activeIds = new Set(vehicles.map((vehicle) => vehicle.routeId));
  const matchingRoutes = routes.filter(
    (route) =>
      route.mode === mode &&
      (routeId === "all" || route.id === routeId) &&
      (route.listed || activeIds.has(route.id)),
  );
  const routeCounts = countVehicles(matchingRoutes, vehicles).sort(
    (a, b) => b.count - a.count,
  );
  const counts = mode === "all" ? modeCounts : routeCounts.slice(0, 8);
  const angledLabels = mode === "commuter" || mode === "ferry";
  const labelWidth =
    Math.max(0, ...counts.map((item) => item.name.length)) * 6.2;
  const horizontalReach = Math.ceil(
    labelWidth * Math.cos((55 * Math.PI) / 180),
  );
  const axisHeight =
    Math.ceil(labelWidth * Math.sin((55 * Math.PI) / 180)) + 20;
  return (
    <>
      <div
        className="chart"
        style={angledLabels ? { height: 165 + axisHeight } : undefined}
        role="img"
        aria-label={counts
          .map((r) => `${r.name}: ${r.count} vehicles`)
          .join(", ")}
      >
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <BarChart
            data={counts}
            margin={{
              top: 8,
              right: 0,
              bottom: 0,
              left: angledLabels ? Math.max(-28, horizontalReach - 55) : -28,
            }}
            accessibilityLayer
          >
            <CartesianGrid
              strokeDasharray="3 5"
              vertical={false}
              stroke="#c9c9be"
            />
            <XAxis
              dataKey="name"
              axisLine={false}
              tickLine={false}
              tick={{ fill: "#383d38", fontSize: 13 }}
              interval={0}
              angle={angledLabels ? -55 : 0}
              textAnchor={angledLabels ? "end" : "middle"}
              height={angledLabels ? axisHeight : undefined}
              tickMargin={angledLabels ? 6 : 0}
              tickFormatter={(v) => {
                if (angledLabels) return String(v);
                const label = String(v)
                  .replace("Green ", "G·")
                  .replace("Mattapan", "Matt")
                  .replace("Orange", "Org")
                  .replace("Commuter Rail", "Rail")
                  .replace("Silver Line", "Silver");
                return label.length > 10 ? `${label.slice(0, 9)}…` : label;
              }}
            />
            <YAxis
              allowDecimals={false}
              axisLine={false}
              tickLine={false}
              tick={{ fill: "#383d38", fontSize: 13 }}
            />
            <Tooltip
              cursor={{ fill: "#0000000a" }}
              contentStyle={{
                background: "#fffff8",
                border: "1px solid #111",
                borderRadius: 3,
                color: "#111",
              }}
            />
            <Bar
              dataKey="count"
              name="Vehicles"
              radius={[3, 3, 0, 0]}
              maxBarSize={26}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
      {vehicles.length === 0 && (
        <p className="chart-empty" role="status">
          No vehicles currently reported for this selection.
        </p>
      )}
      {mode !== "all" && routeCounts.length > 8 && (
        <p className="chart-empty">Top 8 routes by vehicles.</p>
      )}
    </>
  );
}
