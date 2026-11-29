import {
    useState,
    useEffect,
    useMemo,
    useCallback,
    useRef
} from "react";
import {
    fetchVehicles,
    fetchRoutes,
    fetchAlerts
} from "../services/mbtaApi";
import {
    createRouteLookup,
    getVehicleAnalytics,
    getSeverityAnalytics,
    getAlertAnalytics,
    getChaosLevel,
    getChaosAnalytics
} from "../utils/analyticsUtils";
import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
    Cell,
    PieChart,
    Pie
} from "recharts";
import AnalyticsTooltip from "../components/AnalyticsTooltip";
import ChaosMeter from "../components/ChaosMeter";

// Refresh analytics data every 60 seconds
const REFRESH_INTERVAL = 60000;

export default function Analytics() {
    // Store MBTA API data
    const [vehicles, setVehicles] = useState([]);
    const [routes, setRoutes] = useState([]);
    const [alerts, setAlerts] = useState([]);

    // Track loading and error states
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    // Control automatic and manual data refreshes
    const [autoRefresh, setAutoRefresh] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [lastRefreshed, setLastRefreshed] = useState(null);

    // Track whether the screen is too narrow for horizontal chart labels
    const [isSmallMobile, setIsSmallMobile] = useState(
        () => window.innerWidth <= 480
    );

    // Prevent overlapping requests and outdated responses
    const activeRequest = useRef(null);

    // Retrieve the latest analytics data
    const loadAnalytics = useCallback(async () => {

        // Prevent overlapping API requests
        if (activeRequest.current !== null) {
            return;
        }

        // Create a unique identifier for this request
        const request = {};
        activeRequest.current = request;

        setRefreshing(true);

        try {

            // Fetch all three datasets concurrently
            const [
                vehicleResponse,
                routeResponse,
                alertResponse
            ] = await Promise.all([
                fetchVehicles({
                    include: "route"
                }),
                fetchRoutes(),
                fetchAlerts({
                    "filter[datetime]": "NOW",
                    "filter[activity]": "ALL",
                    include: "routes"
                })
            ]);

            // Ignore outdated responses
            if (activeRequest.current !== request) {
                return;
            }

            // Update analytics datasets
            setVehicles(vehicleResponse.data);
            setRoutes(routeResponse.data);
            setAlerts(alertResponse.data);

            // Record the successful refresh
            setLastRefreshed(new Date());
            setError(null);

        } catch (err) {

            // Only update errors for the current request
            if (activeRequest.current === request) {
                setError(err.message);
            }

        } finally {

            // Reset loading states for the current request
            if (activeRequest.current === request) {
                activeRequest.current = null;
                setLoading(false);
                setRefreshing(false);
            }
        }

    }, []);

    // Fetch analytics data when the page mounts
    useEffect(() => {

        const timeoutId = setTimeout(loadAnalytics, 0);

        return () => {
            clearTimeout(timeoutId);
            activeRequest.current = null;
        };

    }, [loadAnalytics]);

    // Automatically refresh analytics data
    useEffect(() => {

        // Do not create an interval when auto-refresh is disabled
        if (!autoRefresh) {
            return;
        }

        const intervalId = setInterval(
            loadAnalytics,
            REFRESH_INTERVAL
        );

        // Remove the interval when leaving the page
        // or disabling automatic refresh
        return () => {
            clearInterval(intervalId);
        };

    }, [autoRefresh, loadAnalytics]);

    // Create a lookup object for efficient route access
    const routeLookup = useMemo(() => {
        return createRouteLookup(routes);
    }, [routes]);

    // Calculate active vehicles by transit category
    const vehicleAnalytics = useMemo(() => {
        return getVehicleAnalytics(vehicles, routeLookup);
    }, [vehicles, routeLookup]);

    // Calculate alerts by severity
    const severityAnalytics = useMemo(() => {
        return getSeverityAnalytics(alerts);
    }, [alerts]);

    // Calculate alerts by transit category
    const alertAnalytics = useMemo(() => {
        return getAlertAnalytics(alerts, routeLookup);
    }, [alerts, routeLookup]);

    // Recalculate Chaos Scores and rank categories from highest to lowest
    const chaosData = useMemo(() => {
        return getChaosAnalytics(vehicles, routes, alerts)
            .sort((a, b) => b.score - a.score);
    }, [vehicles, routes, alerts]);

    // Calculate the overall MBTA Chaos Score
    const overallChaosScore = useMemo(() => {
        if (chaosData.length === 0) {
            return 0;
        }

        const totalScore = chaosData.reduce(
            (sum, category) => sum + category.score,
            0
        );

        return Math.round(totalScore / chaosData.length);
    }, [chaosData]);

    // Determine the classification of the overall Chaos Score
    const overallChaosLevel = getChaosLevel(overallChaosScore);

    // Update chart label formatting when the screen size changes
    useEffect(() => {
        const mediaQuery = window.matchMedia("(max-width: 480px)");

        function handleScreenChange(event) {
            setIsSmallMobile(event.matches);
        }

        mediaQuery.addEventListener("change", handleScreenChange);

        return () => {
            mediaQuery.removeEventListener("change", handleScreenChange);
        };
    }, []);

    return (
        <section className="page">

            <div className="page-header">
                <h1>Analytics</h1>

                <p>
                    Explore the data behind Boston's transit system
                    and discover how chaotic your commute really is.
                </p>
            </div>

            {/* Loading state */}
            {loading && (
                <p className="page-loading">
                    Loading analytics data...
                </p>
            )}

            {/* Error state */}
            {error && (
                <p className="refresh-error" role="alert">
                    Unable to load analytics data: {error}
                    {lastRefreshed &&
                        " Displaying the last successfully retrieved data."}
                </p>
            )}

            {/* Analytics refresh controls */}
            <div className="refresh-panel">

                <div className="refresh-controls">

                    <button
                        type="button"
                        className="refresh-button"
                        onClick={loadAnalytics}
                        disabled={loading || refreshing}
                    >
                        <span
                            className={`refresh-icon ${
                                refreshing ? "spinning" : ""
                            }`}
                            aria-hidden="true"
                        >
                            ↻
                        </span>

                        {refreshing ? "Refreshing..." : "Refresh Now"}
                    </button>

                    <label className="auto-refresh-control">

                        <input
                            type="checkbox"
                            className="refresh-toggle"
                            checked={autoRefresh}
                            onChange={(event) =>
                                setAutoRefresh(event.target.checked)
                            }
                        />

                        <span>Auto-refresh</span>

                    </label>

                </div>

                <div className="refresh-information">

                    <div className="refresh-status">

                        <span
                            className={`refresh-status-dot ${
                                autoRefresh ? "active" : ""
                            }`}
                        />

                        <span>
                            {autoRefresh
                                ? `Updating every ${REFRESH_INTERVAL / 1000} seconds`
                                : "Automatic updates paused"}
                        </span>

                    </div>

                    <span className="last-refreshed">
                        Last refreshed:{" "}
                        {lastRefreshed
                            ? lastRefreshed.toLocaleTimeString("en-US", {
                                timeZone: "America/New_York"
                            })
                            : "Not yet refreshed"}
                    </span>

                </div>

            </div>

            {!loading && lastRefreshed && (                

                <div className="analytics-grid">

                    <section className="chaos-section">

                        <div className="chaos-section-header">
                            <h2>MBTA Chaos Meter</h2>
                            <p>
                                A real-time estimate of transit disruption across
                                the MBTA network.
                            </p>
                        </div>

                        {/* Overall MBTA Chaos Score */}
                        <ChaosMeter
                            name="System Chaos Score"
                            score={overallChaosScore}
                            chaosLevel={overallChaosLevel.level}
                            chaosColor={overallChaosLevel.color}
                            vehicles={vehicles.length}
                            alerts={alerts.length}
                            overall={true}
                        />

                        {/* Individual transit category Chaos Scores */}
                        <div className="chaos-grid">
                            {chaosData.map((category) => (
                                <ChaosMeter
                                    key={category.id}
                                    name={category.name}
                                    score={category.score}
                                    chaosLevel={category.chaosLevel}
                                    chaosColor={category.chaosColor}
                                    color={category.color}
                                    vehicles={category.vehicles}
                                    alerts={category.alerts}
                                />
                            ))}
                        </div>

                        <details className="chaos-methodology">
                            <summary>How is the Chaos Score calculated?</summary>

                            <div className="chaos-methodology-content">
                                <p>
                                    The Chaos Score is a custom metric ranging from
                                    0 to 100 that estimates the level of disruption
                                    across the MBTA network.
                                </p>

                                <h4>1. Alert Severity</h4>
                                <p>
                                    Each active alert is assigned a severity rating
                                    by the MBTA.
                                </p>

                                <h4>2. Disruption Weight</h4>
                                <p>
                                    Alerts are weighted based on their effect.
                                    Service suspensions and delays generally
                                    contribute more than informational alerts.
                                </p>

                                <h4>3. Vehicle Normalization</h4>
                                <p>
                                    Weighted alert impacts are normalized using
                                    active vehicle counts to account for differences
                                    in the size of each transit category.
                                </p>

                                <h4>4. System-wide Score</h4>
                                <p>
                                    The overall score is calculated by averaging
                                    the scores of all eight transit categories.
                                </p>

                                <p className="chaos-disclaimer">
                                    The Chaos Score is an unofficial estimate of
                                    general service disruption, not an official
                                    MBTA reliability metric or a prediction of
                                    individual travel conditions.
                                </p>
                            </div>
                        </details>

                    </section>

                    {/* Active vehicles by transit category */}
                    <div className="analytics-card analytics-card-wide">

                        <div className="analytics-card-header">

                            <h2>Active Vehicles by Transit Category</h2>

                            <p>
                                Current vehicle distribution across the MBTA network.
                            </p>

                        </div>

                        <div className="analytics-chart">

                            <ResponsiveContainer width="100%" height="100%">

                                <BarChart
                                    data={vehicleAnalytics}
                                    margin={{
                                        top: 10,
                                        right: 10,
                                        left: -15,
                                        bottom: 5
                                    }}
                                >

                                    <CartesianGrid
                                        strokeDasharray="3 3"
                                        stroke="#303C4D"
                                        vertical={false}
                                    />

                                    <XAxis
                                        dataKey="line"
                                        interval={0}
                                        angle={isSmallMobile ? -45 : 0}
                                        textAnchor={isSmallMobile ? "end" : "middle"}
                                        height={isSmallMobile ? 50 : 30}
                                        tick={{
                                            fill: "#94A3B8",
                                            fontSize: isSmallMobile ? 10 : 12
                                        }}
                                    />

                                    <YAxis
                                        stroke="#94A3B8"
                                        tickLine={false}
                                        axisLine={false}
                                        allowDecimals={false}
                                        tick={{ fontSize: 12 }}
                                    />

                                    <Tooltip
                                        content={
                                            <AnalyticsTooltip valueLabel="Vehicles" />
                                        }
                                        cursor={{
                                            fill: "rgba(148, 163, 184, 0.08)"
                                        }}
                                    />

                                    <Bar
                                        dataKey="vehicles"
                                        radius={[5, 5, 0, 0]}
                                        maxBarSize={65}
                                    >

                                        {vehicleAnalytics.map((category) => (
                                            <Cell
                                                key={category.id}
                                                fill={category.color}
                                            />
                                        ))}

                                    </Bar>

                                </BarChart>

                            </ResponsiveContainer>

                        </div>

                    </div>

                    {/* Alert severity distribution */}
                    <div className="analytics-card">

                        <div className="analytics-card-header">

                            <h2>Alert Severity Distribution</h2>

                            <p>
                                Breakdown of active alerts by severity level.
                            </p>

                        </div>

                        {alerts.length === 0 ? (

                            <div className="analytics-empty">
                                No active service alerts.
                            </div>

                        ) : (

                            <div className="analytics-donut-container">

                                <div className="analytics-donut-chart">

                                    <ResponsiveContainer width="100%" height="100%">

                                        <PieChart>

                                            <Pie
                                                data={severityAnalytics}
                                                dataKey="count"
                                                nameKey="name"
                                                cx="50%"
                                                cy="50%"
                                                innerRadius="58%"
                                                outerRadius="85%"
                                                paddingAngle={2}
                                                stroke="none"
                                            >

                                                {severityAnalytics.map((severity) => (
                                                    <Cell
                                                        key={severity.name}
                                                        fill={severity.color}
                                                    />
                                                ))}

                                            </Pie>

                                            <Tooltip
                                                content={
                                                    <AnalyticsTooltip valueLabel="Alerts" />
                                                }
                                            />

                                        </PieChart>

                                    </ResponsiveContainer>

                                    {/* Total alerts displayed in the center */}
                                    <div className="analytics-donut-center">

                                        <strong>{alerts.length}</strong>

                                        <span>Total Alerts</span>

                                    </div>

                                </div>

                                {/* Severity legend */}
                                <div className="analytics-severity-legend">

                                    {severityAnalytics.map((severity) => (

                                        <div
                                            key={severity.name}
                                            className="analytics-severity-row"
                                        >

                                            <span
                                                className="analytics-legend-dot"
                                                style={{
                                                    backgroundColor: severity.color
                                                }}
                                            />

                                            <span className="analytics-severity-name">
                                                {severity.name}
                                            </span>

                                            <strong>{severity.count}</strong>

                                            <span className="analytics-severity-percentage">

                                                {(
                                                    severity.count / alerts.length * 100
                                                ).toFixed(1)}%

                                            </span>

                                        </div>

                                    ))}

                                </div>

                            </div>

                        )}

                    </div>

                    {/* Service alerts by transit category */}
                    <div className="analytics-card">

                        <div className="analytics-card-header">

                            <h2>Alerts by Transit Category</h2>

                            <p>
                                Number of active alerts affecting each transit category.
                            </p>

                        </div>

                        <div className="analytics-chart analytics-chart-horizontal">

                            <ResponsiveContainer width="100%" height="100%">

                                <BarChart
                                    data={alertAnalytics}
                                    layout="vertical"
                                    margin={{
                                        top: 5,
                                        right: 15,
                                        left: 0,
                                        bottom: 5
                                    }}
                                >

                                    <CartesianGrid
                                        strokeDasharray="3 3"
                                        stroke="#303C4D"
                                        horizontal={false}
                                    />

                                    <XAxis
                                        type="number"
                                        stroke="#94A3B8"
                                        tickLine={false}
                                        axisLine={false}
                                        allowDecimals={false}
                                        tick={{ fontSize: 12 }}
                                    />

                                    <YAxis
                                        type="category"
                                        dataKey="line"
                                        stroke="#94A3B8"
                                        tickLine={false}
                                        axisLine={false}
                                        tick={{ fontSize: 12 }}
                                        width={70}
                                    />

                                    <Tooltip
                                        content={
                                            <AnalyticsTooltip valueLabel="Alerts" />
                                        }
                                        cursor={{
                                            fill: "rgba(148, 163, 184, 0.08)"
                                        }}
                                    />

                                    <Bar
                                        dataKey="alerts"
                                        radius={[0, 5, 5, 0]}
                                        maxBarSize={25}
                                    >

                                        {alertAnalytics.map((category) => (
                                            <Cell
                                                key={category.id}
                                                fill={category.color}
                                            />
                                        ))}

                                    </Bar>

                                </BarChart>

                            </ResponsiveContainer>

                        </div>

                        <p className="analytics-chart-note">
                            Alerts affecting multiple transit categories may be
                            counted in more than one category.
                        </p>

                    </div>

                </div>

            )}

        </section>
    );
}