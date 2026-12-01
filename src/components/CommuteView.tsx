import { useCallback, useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import {
  groupPredictions,
  loadPredictions,
  loadStations,
  type ArrivalGroup,
} from "../data/commute";
import { useFeed } from "../data/useLiveData";
import { SERVICE_MODES, type Route, type Stop } from "../data/types";

const STORAGE_KEY = "chaos-meter:commute:v1";

function readSaved(): Stop[] {
  try {
    const value: unknown = JSON.parse(
      localStorage.getItem(STORAGE_KEY) ?? "[]",
    );
    if (!Array.isArray(value)) return [];
    return value.filter(
      (stop): stop is Stop =>
        typeof stop === "object" &&
        stop !== null &&
        typeof stop.id === "string" &&
        typeof stop.name === "string",
    );
  } catch {
    return [];
  }
}

function countdown(time: string | null, now: number): string {
  if (!time || !Number.isFinite(Date.parse(time))) return "Time unavailable";
  const minutes = Math.ceil((Date.parse(time) - now) / 60000);
  return minutes <= 1 ? "Now" : `${minutes} min`;
}

function RouteLabel({ routeId, routes }: { routeId: string; routes: Route[] }) {
  const route = routes.find((item) => item.id === routeId);
  return (
    <span className="arrival-route">
      <span
        className="route-dot"
        style={{ background: route?.color ?? "#777" }}
        aria-hidden="true"
      />
      {route?.shortName ?? routeId}
    </span>
  );
}

function ArrivalHeading({
  group,
  routes,
  now,
  expandable,
}: {
  group: ArrivalGroup;
  routes: Route[];
  now: number;
  expandable: boolean;
}) {
  const next = group.arrivals[0];
  return (
    <>
      <RouteLabel routeId={next.routeId} routes={routes} />
      <span className="arrival-destination">
        {group.destination}
        {next.status && <small>{next.status}</small>}
      </span>
      <span className="arrival-time">
        <strong>{countdown(next.time, now)}</strong>
        {expandable && (
          <ChevronDown
            size={16}
            className="arrival-chevron"
            aria-hidden="true"
          />
        )}
      </span>
      {expandable && (
        <span className="visually-hidden">
          {group.arrivals.length - 1} more arrivals
        </span>
      )}
    </>
  );
}

function laterArrival(time: string | null, now: number): string {
  const label = countdown(time, now);
  if (label === "Now") return "Also now";
  return label === "Time unavailable" ? label : `Also in ${label}`;
}

export default function CommuteView({
  routes,
  auto,
}: {
  routes: Route[];
  auto: boolean;
}) {
  const [saved, setSaved] = useState<Stop[]>(readSaved);
  const [query, setQuery] = useState("");
  const [searchRoute, setSearchRoute] = useState("subway");
  const [storageError, setStorageError] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const stationLoader = useCallback(
    (signal: AbortSignal) => loadStations(signal, searchRoute),
    [searchRoute],
  );
  const stations = useFeed(stationLoader, Infinity, true);
  const ids = saved.map((stop) => stop.id).join(",");
  const fetchPredictions = useCallback(
    (signal: AbortSignal) => loadPredictions(ids ? ids.split(",") : [], signal),
    [ids],
  );
  const predictions = useFeed(fetchPredictions, 30000, auto);
  const arrivalNow = Math.max(now, predictions.updatedAt ?? 0);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);

  const persist = (next: Stop[]) => {
    setSaved(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  };
  const matches = query.trim()
    ? stations.data
        .filter(
          (stop) =>
            stop.name
              .toLocaleLowerCase()
              .includes(query.trim().toLocaleLowerCase()) &&
            !saved.some((item) => item.id === stop.id),
        )
        .slice(0, 10)
    : [];

  return (
    <section className="commute-view" aria-labelledby="commute-heading">
      <div className="commute-heading">
        <div>
          <h2 id="commute-heading">My Commute</h2>
          <p>Save your stops and see upcoming arrivals.</p>
        </div>
        {saved.length > 0 && (
          <button
            className="refresh-button"
            onClick={() => void predictions.refresh()}
            disabled={predictions.loading}
          >
            Refresh arrivals
          </button>
        )}
      </div>
      <div className="commute-search">
        <label htmlFor="commute-route">Choose a route</label>
        <select
          id="commute-route"
          value={searchRoute}
          onChange={(event) => {
            setSearchRoute(event.target.value);
            setQuery("");
          }}
        >
          <option value="subway">All subway routes</option>
          {SERVICE_MODES.map((mode) => {
            const choices = routes.filter(
              (route) => route.mode === mode.id && route.listed,
            );
            return choices.length ? (
              <optgroup key={mode.id} label={mode.label}>
                {choices.map((route) => (
                  <option key={route.id} value={route.id}>
                    {route.shortName === route.name
                      ? route.name
                      : `${route.shortName} · ${route.name}`}
                  </option>
                ))}
              </optgroup>
            ) : null;
          })}
        </select>
        <label htmlFor="station-search">Find a stop</label>
        <input
          id="station-search"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search by stop name"
          autoComplete="off"
        />
        {stations.error && (
          <p role="status">
            Stop search is unavailable.{" "}
            <button
              className="inline-link"
              onClick={() => void stations.refresh()}
            >
              Try again
            </button>
          </p>
        )}
        {stations.loading && <p>Loading stops…</p>}
        {query.trim() &&
          !stations.loading &&
          stations.updatedAt &&
          (matches.length ? (
            <ul className="stop-results">
              {matches.map((stop) => (
                <li key={stop.id}>
                  <button
                    onClick={() => {
                      persist([...saved, stop]);
                      setQuery("");
                    }}
                  >
                    Add {stop.name}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p>No matching stops to add.</p>
          ))}
      </div>
      {storageError && (
        <div className="feed-notice" role="status">
          Your browser could not save these stops. They will only remain for
          this visit.
        </div>
      )}
      {!saved.length ? (
        <div className="commute-empty">
          <h3>No saved stops yet</h3>
          <p>Search for a stop above to see its next arrivals here.</p>
        </div>
      ) : (
        <>
          {predictions.error && (
            <div className="commute-update" role="status">
              Arrivals may be outdated: {predictions.error}
            </div>
          )}
          {saved.map((stop) => {
            const groups = groupPredictions(
              predictions.data,
              stop.id,
              routes,
              arrivalNow,
            );
            return (
              <article className="saved-stop" key={stop.id}>
                <div className="saved-stop-heading">
                  <h3>{stop.name}</h3>
                  <button
                    className="remove-stop"
                    onClick={() =>
                      persist(saved.filter((item) => item.id !== stop.id))
                    }
                    aria-label={`Remove ${stop.name}`}
                  >
                    Remove
                  </button>
                </div>
                {groups.length ? (
                  <ul className="arrival-list">
                    {groups.map((group) => (
                      <li key={group.key} className="arrival-group">
                        {group.arrivals.length > 1 ? (
                          <details>
                            <summary className="arrival-row">
                              <ArrivalHeading
                                group={group}
                                routes={routes}
                                now={arrivalNow}
                                expandable
                              />
                            </summary>
                            <ul
                              className="additional-arrivals"
                              aria-label={`More arrivals toward ${group.destination}`}
                            >
                              {group.arrivals.slice(1).map((arrival) => (
                                <li key={arrival.id}>
                                  <RouteLabel
                                    routeId={arrival.routeId}
                                    routes={routes}
                                  />
                                  <span className="additional-time">
                                    {laterArrival(arrival.time, arrivalNow)}
                                    {arrival.status && (
                                      <small>{arrival.status}</small>
                                    )}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          </details>
                        ) : (
                          <div className="arrival-row">
                            <ArrivalHeading
                              group={group}
                              routes={routes}
                              now={arrivalNow}
                              expandable={false}
                            />
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="no-arrivals">
                    {predictions.loading
                      ? "Loading arrivals…"
                      : predictions.error && !predictions.updatedAt
                        ? "Arrivals are unavailable. Please try again."
                        : "No upcoming live predictions for this stop."}
                  </p>
                )}
              </article>
            );
          })}
        </>
      )}
      <p className="commute-footnote">
        Saved on this device. Arrival times are MBTA predictions and may change.
      </p>
    </section>
  );
}
