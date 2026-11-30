import { useState, useEffect, useMemo } from "react";
import {
    fetchStops,
    fetchPredictions
} from "../services/mbtaApi";

const SAVED_STOPS_KEY = "mbta-saved-stops";

// Automatically refresh arrival predictions every 30 seconds
const PREDICTION_REFRESH_INTERVAL = 30000;

// Maximum number of predictions displayed per saved stop
const MAX_PREDICTIONS = 5;

// Convert a predicted arrival time into a readable countdown
function formatPredictionTime(predictionTime, currentTime) {

    if (!predictionTime) {
        return "Unavailable";
    }

    const arrivalTime = new Date(predictionTime).getTime();

    if (!Number.isFinite(arrivalTime)) {
        return "Unavailable";
    }

    const difference = arrivalTime - currentTime;

    const minutes = Math.ceil(difference / 60000);

    if (minutes <= 0) {
        return "Now";
    }

    if (minutes === 1) {
        return "1 min";
    }

    return `${minutes} min`;
}

// Convert raw MBTA predictions into display-ready objects
function processPredictions(response) {

    const routeLookup = {};
    const tripLookup = {};

    // Store related route and trip information
    (response.included || []).forEach((item) => {

        if (item.type === "route") {
            routeLookup[item.id] = item.attributes;
        }

        if (item.type === "trip") {
            tripLookup[item.id] = item.attributes;
        }
    });

    const currentTime = Date.now();

    return response.data

        // Exclude canceled predictions
        .filter((prediction) =>
            prediction.attributes.schedule_relationship !== "CANCELLED"
        )

        // Extract relevant information from each prediction
        .map((prediction) => {

            const attributes = prediction.attributes;

            const routeId =
                prediction.relationships.route?.data?.id;

            const tripId =
                prediction.relationships.trip?.data?.id;

            const route = routeLookup[routeId];
            const trip = tripLookup[tripId];

            // Some predictions only provide departure times
            const predictionTime =
                attributes.arrival_time ||
                attributes.departure_time;

            return {
                id: prediction.id,

                routeId,

                routeName:
                    route?.long_name ||
                    route?.short_name ||
                    routeId ||
                    "Unknown Route",

                shortName: route?.short_name || "",

                color: route?.color
                    ? `#${route.color}`
                    : "#94A3B8",

                destination:
                    trip?.headsign ||
                    route?.direction_destinations?.[
                        attributes.direction_id
                    ] ||
                    route?.direction_names?.[
                        attributes.direction_id
                    ] ||
                    "Unknown Destination",

                predictionTime,

                status: attributes.status
            };
        })

        // Exclude missing, invalid, or expired predictions
        .filter((prediction) =>
            prediction.predictionTime &&
            new Date(prediction.predictionTime).getTime() >= currentTime
        )

        // Display the earliest arrivals first
        .sort((a, b) =>
            new Date(a.predictionTime) -
            new Date(b.predictionTime)
        )

        // Limit the number of displayed predictions
        .slice(0, MAX_PREDICTIONS);
}

// Display upcoming arrival predictions for a saved stop
function ArrivalPredictions({ predictionData, currentTime }) {

    // Display only predictions that have not passed
    const predictions = (predictionData?.predictions || [])
        .filter((prediction) =>
            new Date(prediction.predictionTime).getTime() >= currentTime
        );

    return (
        <div className="arrival-predictions">

            {/* Predictions header */}
            <div className="arrival-predictions-header">
                <h4>Upcoming Arrivals</h4>

                {predictionData && !predictionData.error && (
                    <span className="predictions-live">
                        <span className="predictions-live-dot" />
                        Live
                    </span>
                )}
            </div>

            {/* Loading state */}
            {!predictionData && (
                <p className="predictions-message">
                    Loading arrival predictions...
                </p>
            )}

            {/* Error state */}
            {predictionData?.error && (
                <p className="predictions-error" role="alert">
                    Unable to retrieve arrival predictions.
                </p>
            )}

            {/* Empty state */}
            {predictionData &&
                !predictionData.error &&
                predictions.length === 0 && (
                    <p className="predictions-message">
                        No upcoming arrivals available.
                    </p>
                )}

            {/* Upcoming arrivals */}
            {!predictionData?.error && predictions.length > 0 && (
                <div className="predictions-list">

                    {predictions.map((prediction) => (
                        <div
                            key={prediction.id}
                            className="prediction-row"
                        >

                            {/* Transit route indicator */}
                            <div
                                className="prediction-route-badge"
                                style={{
                                    backgroundColor: prediction.color,
                                    color: ["#FFC72C", "#ED8B00"].includes(
                                        prediction.color.toUpperCase()
                                    )
                                        ? "#111827"
                                        : "#FFFFFF"
                                }}
                            >
                                {prediction.shortName ||
                                    prediction.routeName.charAt(0)}
                            </div>

                            {/* Route and destination information */}
                            <div className="prediction-info">
                                <h5>{prediction.routeName}</h5>

                                <p>{prediction.destination}</p>

                                {prediction.status && (
                                    <span className="prediction-status">
                                        {prediction.status}
                                    </span>
                                )}
                            </div>

                            {/* Arrival countdown */}
                            <div className="prediction-time">
                                {formatPredictionTime(
                                    prediction.predictionTime,
                                    currentTime
                                )}
                            </div>

                        </div>
                    ))}

                </div>
            )}
        </div>
    );
}

export default function MyCommute() {
    // Store all stops returned by the MBTA API
    const [stops, setStops] = useState([]);

    // Track whether stop data is loading
    const [stopsLoading, setStopsLoading] = useState(true);

    // Store errors when retrieving stop data
    const [stopsError, setStopsError] = useState(null);

    // Store the user's current stop search query
    const [searchQuery, setSearchQuery] = useState("");

    // Store the stop selected by the user
    const [selectedStop, setSelectedStop] = useState(null);

    // Store bookmarked stops and restore them from localStorage
    const [savedStops, setSavedStops] = useState(() => {
        try {
            const storedStops = localStorage.getItem(SAVED_STOPS_KEY);

            if (!storedStops) {
                return [];
            }

            const parsedStops = JSON.parse(storedStops);

            return Array.isArray(parsedStops) ? parsedStops : [];
        } catch {
            return [];
        }
    });

    // Control the visibility of the search dropdown
    const [showSearchResults, setShowSearchResults] = useState(false);

    // Store arrival predictions for each saved stop
    const [predictionsByStop, setPredictionsByStop] = useState({});

    // Store the current time for live countdowns
    const [currentTime, setCurrentTime] = useState(Date.now);

    // Retrieve MBTA stops when the page mounts
    useEffect(() => {
        let cancelled = false;

        async function loadStops() {
            try {
                const response = await fetchStops();

                if (!cancelled) {
                    setStops(response.data);
                }
            } catch (err) {
                if (!cancelled) {
                    setStopsError(err.message);
                }
            } finally {
                if (!cancelled) {
                    setStopsLoading(false);
                }
            }
        }

        loadStops();

        return () => {
            cancelled = true;
        };
    }, []);

    // Persist bookmarked stops whenever they change
    useEffect(() => {
        try {
            localStorage.setItem(
                SAVED_STOPS_KEY,
                JSON.stringify(savedStops)
            );
        } catch (err) {
            console.error("Unable to save bookmarked stops:", err);
        }
    }, [savedStops]);

    // Filter stops based on the user's search query
    const matchingStops = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();

        // Require at least two characters before searching
        if (query.length < 2) {
            return [];
        }

        return stops
            .filter((stop) => {
                const name = stop.attributes.name || "";
                const locationType = stop.attributes.location_type;

                // Only include passenger stops and parent stations
                const validLocation =
                    locationType === 0 || locationType === 1;

                return validLocation &&
                    name.toLowerCase().includes(query);
            })
            .sort((a, b) => {
                const aName = a.attributes.name.toLowerCase();
                const bName = b.attributes.name.toLowerCase();

                // Prioritize exact name matches
                const aExact = aName === query;
                const bExact = bName === query;

                if (aExact !== bExact) {
                    return aExact ? -1 : 1;
                }

                // Prioritize names beginning with the search query
                const aStarts = aName.startsWith(query);
                const bStarts = bName.startsWith(query);

                if (aStarts !== bStarts) {
                    return aStarts ? -1 : 1;
                }

                // Prioritize parent stations
                const aStation = a.attributes.location_type === 1;
                const bStation = b.attributes.location_type === 1;

                if (aStation !== bStation) {
                    return aStation ? -1 : 1;
                }

                // Sort remaining results alphabetically
                return aName.localeCompare(bName);
            })
            .slice(0, 10);
    }, [stops, searchQuery]);

    // Update the search query as the user types
    function handleSearchChange(event) {
        setSearchQuery(event.target.value);
        setSelectedStop(null);
        setShowSearchResults(true);
    }

    // Store the selected stop and close the dropdown
    function handleStopSelect(stop) {
        setSelectedStop(stop);
        setSearchQuery(stop.attributes.name);
        setShowSearchResults(false);
    }

    // Reset the stop search
    function clearSearch() {
        setSearchQuery("");
        setSelectedStop(null);
        setShowSearchResults(false);
    }

    // Add the selected stop to the user's bookmarked stops
    function saveStop() {
        // Prevent saving when no stop is selected
        if (!selectedStop) {
            return;
        }

        // Store only the information needed for saved stops
        const newStop = {
            id: selectedStop.id,
            name: selectedStop.attributes.name,
            platform: selectedStop.attributes.platform_name,
            description: selectedStop.attributes.description,
            locationType: selectedStop.attributes.location_type
        };

        setSavedStops((previousStops) => {
            // Prevent duplicate bookmarked stops
            const alreadySaved = previousStops.some(
                (stop) => stop.id === newStop.id
            );

            if (alreadySaved) {
                return previousStops;
            }

            return [...previousStops, newStop];
        });
    }

    // Remove a bookmarked stop using its unique ID
    function removeStop(stopId) {
        setSavedStops((previousStops) =>
            previousStops.filter((stop) => stop.id !== stopId)
        );
    }

    // Determine whether the selected stop is already bookmarked
    const isSelectedStopSaved = selectedStop
        ? savedStops.some((stop) => stop.id === selectedStop.id)
        : false;

    // Fetch and periodically refresh predictions for saved stops
    useEffect(() => {

        if (savedStops.length === 0) {
            return;
        }

        let cancelled = false;
        let requestInProgress = false;

        async function loadPredictions() {

            // Prevent overlapping prediction requests
            if (requestInProgress) {
                return;
            }

            requestInProgress = true;

            try {

                // Fetch predictions for all saved stops concurrently
                const results = await Promise.all(

                    savedStops.map(async (stop) => {

                        try {

                            const response = await fetchPredictions({
                                "filter[stop]": stop.id,
                                include: "route,trip"
                            });

                            return {
                                stopId: stop.id,
                                predictions: processPredictions(response),
                                error: null
                            };

                        } catch (err) {

                            // Handle errors independently for each stop
                            return {
                                stopId: stop.id,
                                predictions: [],
                                error: err.message
                            };
                        }
                    })
                );

                if (!cancelled) {

                    const updatedPredictions = {};

                    results.forEach((result) => {

                        updatedPredictions[result.stopId] = {
                            predictions: result.predictions,
                            error: result.error
                        };
                    });

                    setPredictionsByStop(updatedPredictions);
                }

            } finally {
                requestInProgress = false;
            }
        }

        // Retrieve predictions immediately
        loadPredictions();

        // Refresh predictions every 30 seconds
        const intervalId = setInterval(
            loadPredictions,
            PREDICTION_REFRESH_INTERVAL
        );

        // Clean up when saved stops change or the page unmounts
        return () => {
            cancelled = true;
            clearInterval(intervalId);
        };

    }, [savedStops]);

    // Update arrival countdowns without making API requests
    useEffect(() => {

        if (savedStops.length === 0) {
            return;
        }

        const intervalId = setInterval(() => {
            setCurrentTime(Date.now());
        }, 1000);

        return () => {
            clearInterval(intervalId);
        };

    }, [savedStops.length]);

    return (
        <section className="page">

            <div className="page-header">
                <h1>My Commute</h1>

                <p>
                    Personalize your commute with saved stops
                    and real-time arrival predictions.
                </p>
            </div>

            {/* Stop search */}
            <div className="commute-card">

                <div className="commute-card-header">
                    <h2>Find a Stop</h2>

                    <p>
                        Search for an MBTA station or stop.
                    </p>
                </div>

                <div className="stop-search">

                    <label
                        htmlFor="stop-search-input"
                        className="stop-search-label"
                    >
                        Search Stops
                    </label>

                    <div className="stop-search-input-wrapper">

                        <input
                            id="stop-search-input"
                            type="text"
                            className="stop-search-input"
                            placeholder="Search MBTA stops..."
                            value={searchQuery}
                            onChange={handleSearchChange}
                            onFocus={() => {
                                if (!selectedStop) {
                                    setShowSearchResults(true);
                                }
                            }}
                            onKeyDown={(event) => {
                                if (event.key === "Escape") {
                                    setShowSearchResults(false);
                                }
                            }}
                            disabled={stopsLoading || !!stopsError}
                            autoComplete="off"
                        />

                        {searchQuery && (
                            <button
                                type="button"
                                className="stop-search-clear"
                                onClick={clearSearch}
                                aria-label="Clear stop search"
                            >
                                ×
                            </button>
                        )}

                    </div>

                    {/* Loading state */}
                    {stopsLoading && (
                        <p className="stop-search-message">
                            Loading MBTA stops...
                        </p>
                    )}

                    {/* Error state */}
                    {stopsError && (
                        <p className="refresh-error" role="alert">
                            Unable to retrieve stops: {stopsError}
                        </p>
                    )}

                    {/* Search results */}
                    {showSearchResults &&
                        searchQuery.trim().length >= 2 &&
                        !stopsLoading &&
                        !stopsError && (

                        <div className="stop-search-results">

                            {matchingStops.length === 0 ? (

                                <p className="stop-search-message">
                                    No matching stops found.
                                </p>

                            ) : (

                                matchingStops.map((stop) => (

                                    <button
                                        key={stop.id}
                                        type="button"
                                        className="stop-search-result"
                                        onClick={() =>
                                            handleStopSelect(stop)
                                        }
                                    >
                                        <span>
                                            {stop.attributes.name}
                                        </span>

                                        <span className="stop-search-result-id">
                                            {stop.attributes.location_type === 1
                                                ? "All platforms"
                                                : stop.attributes.platform_name ||
                                                stop.attributes.description ||
                                                `Stop ID: ${stop.id}`}
                                        </span>
                                    </button>

                                ))

                            )}

                        </div>

                    )}

                </div>

                {/* Selected stop */}
                {selectedStop && (
                    <div className="selected-stop">

                        <div>
                            <span className="selected-stop-label">
                                Selected Stop
                            </span>

                            <h3>
                                {selectedStop.attributes.name}
                            </h3>

                            <p>
                                {selectedStop.attributes.location_type === 1
                                    ? "All platforms"
                                    : selectedStop.attributes.platform_name ||
                                    selectedStop.attributes.description ||
                                    `Stop ID: ${selectedStop.id}`}
                            </p>
                        </div>
                        <button
                            type="button"
                            className="save-stop-button"
                            onClick={saveStop}
                            disabled={isSelectedStopSaved}
                        >
                            {isSelectedStopSaved ? "✓ Stop Saved" : "+ Save Stop"}
                        </button>

                    </div>
                )}

            </div>

            {/* Display the user's bookmarked stops */}
            <section className="saved-stops-section">
                <div className="saved-stops-header">
                    <h2>Saved Stops</h2>
                    <p>
                        Your favorite MBTA stops, all in one place. Predictions update every 30 seconds.
                    </p>
                </div>

                {savedStops.length === 0 ? (
                    <div className="saved-stops-empty">
                        <h3>No saved stops yet</h3>
                        <p>
                            Search for a station or stop above to
                            start building your daily commute.
                        </p>
                    </div>
                ) : (
                    <div className="saved-stops-grid">
                        {savedStops.map((stop) => (
                            <article
                                key={stop.id}
                                className="saved-stop-card"
                            >

                                {/* Saved stop header */}
                                <div className="saved-stop-card-header">

                                    <div className="saved-stop-info">
                                        <h3>{stop.name}</h3>

                                        <p>
                                            {stop.locationType === 1
                                                ? "All platforms"
                                                : stop.platform ||
                                                stop.description ||
                                                `Stop ID: ${stop.id}`}
                                        </p>
                                    </div>

                                    <button
                                        type="button"
                                        className="remove-stop-button"
                                        onClick={() => removeStop(stop.id)}
                                        aria-label={`Remove ${stop.name} ${
                                            stop.platform || stop.id
                                        } from saved stops`}
                                    >
                                        Remove
                                    </button>

                                </div>

                                {/* Live arrival predictions */}
                                <ArrivalPredictions
                                    predictionData={predictionsByStop[stop.id]}
                                    currentTime={currentTime}
                                />

                            </article>
                        ))}
                    </div>
                )}
            </section>

        </section>
    );
}