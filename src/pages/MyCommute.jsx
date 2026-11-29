import { useState, useEffect, useMemo } from "react";
import { fetchStops } from "../services/mbtaApi";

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

    // Control the visibility of the search dropdown
    const [showSearchResults, setShowSearchResults] = useState(false);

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
                                Stop ID: {selectedStop.id}
                            </p>
                        </div>

                    </div>
                )}

            </div>

            {/* Saved stops placeholder */}
            <div className="commute-card">

                <div className="commute-card-header">
                    <h2>Your Saved Stops</h2>

                    <p>
                        Quickly access your favorite MBTA stops.
                    </p>
                </div>

                <div className="commute-empty">
                    <span
                        className="commute-empty-icon"
                        aria-hidden="true"
                    >
                        ☆
                    </span>

                    <h3>No saved stops yet</h3>

                    <p>
                        Search for a stop to start personalizing
                        your commute.
                    </p>
                </div>

            </div>

        </section>
    );
}