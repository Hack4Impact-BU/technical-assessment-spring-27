// CommuteView.tsx: saved stations with live countdowns to the next trains. Saved in localStorage.
import { useEffect, useState } from "react";
import { getArrivals, getStations, type Arrival, type Station } from "../api/mbta";
import { routeColor } from "../lines";

const STORAGE_KEY = "chaos-meter:commute";
const ARRIVALS_REFRESH_MS = 30_000;

// Read saved stations from the browser. If the data is missing or broken, start empty.
function loadSaved(): Station[] {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
  } catch {
    return [];
  }
}

// 125000 ms -> "2:05"
function formatCountdown(ms: number): string {
  if (ms <= 0) return "Now";
  const minutes = Math.floor(ms / 60_000);
  const seconds = Math.floor((ms % 60_000) / 1000);
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

interface ArrivalGroup {
  routeId: string;
  headsign: string;
  times: number[];
}

// Group a station's arrivals by line + destination, keeping the next 3 trains of each
function groupArrivals(arrivals: Arrival[], now: number): ArrivalGroup[] {
  const groups = new Map<string, ArrivalGroup>();
  for (const a of arrivals) {
    if (a.time < now - 30_000) continue; // already left
    const key = `${a.routeId}|${a.headsign}`;
    const group = groups.get(key) ?? { routeId: a.routeId, headsign: a.headsign, times: [] };
    group.times.push(a.time);
    groups.set(key, group);
  }
  return [...groups.values()]
    .map((g) => ({ ...g, times: g.times.sort((a, b) => a - b).slice(0, 3) }))
    .sort((a, b) => a.routeId.localeCompare(b.routeId) || a.headsign.localeCompare(b.headsign));
}

export default function CommuteView() {
  const [saved, setSaved] = useState<Station[]>(loadSaved); // lazy: loadSaved runs only on the first render
  const [stations, setStations] = useState<Station[]>([]);
  const [choice, setChoice] = useState("");
  const [arrivals, setArrivals] = useState<Record<string, Arrival[]>>({});
  const [now, setNow] = useState(() => Date.now());
  const [error, setError] = useState<string | null>(null);

  // 1. Save to localStorage every time the list changes
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
  }, [saved]);

  // 2. Load the station list once
  useEffect(() => {
    getStations()
      .then(setStations)
      .catch((err: Error) => setError(err.message));
  }, []);

  // 3. Fetch arrivals for every saved station, now and every 30 seconds
  useEffect(() => {
    const load = () => {
      Promise.all(saved.map((s) => getArrivals(s.id)))
        .then((lists) => {
          const next: Record<string, Arrival[]> = {};
          saved.forEach((s, i) => {
            next[s.id] = lists[i];
          });
          setArrivals(next);
          setError(null);
        })
        .catch((err: Error) => setError(err.message));
    };
    load();
    const id = setInterval(load, ARRIVALS_REFRESH_MS);
    return () => clearInterval(id);
  }, [saved]);

  // 4. Tick the clock every second so the countdowns move
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const addStation = () => {
    const station = stations.find((s) => s.id === choice);
    if (!station) return;
    setSaved([...saved, station]);
    setChoice("");
  };

  const removeStation = (id: string) => {
    setSaved(saved.filter((s) => s.id !== id));
  };

  // Don't offer stations that are already saved
  const options = stations.filter((s) => !saved.some((x) => x.id === s.id));

  return (
    <section className="content-section">
      <div className="section-heading">
        <div>
          <span className="section-kicker">Personal departures</span>
          <h2>My commute</h2>
        </div>
        <p>Saved in this browser<br />countdowns update live</p>
      </div>
      <p className="section-intro">Build your daily departure board. Save the stations you use most and keep the next trains within sight.</p>
      {error && <p className="status">{error}</p>}

      {/* Decorative banner with a drawn subway front */}
      <div className="departure-marquee" aria-hidden="true">
        <div className="subway-front">
          <span className="subway-window" />
          <span className="subway-window" />
          <i />
          <i />
        </div>
        <div className="departure-marquee-copy">
          <span>Passenger information</span>
          <strong>Your daily departure board</strong>
        </div>
        <div className="platform-arrow">
          <small>To trains</small>
          <b>→</b>
        </div>
      </div>

      <div className="commute-picker">
        <select value={choice} onChange={(e) => setChoice(e.target.value)} aria-label="Choose a station">
          <option value="">Choose a station…</option>
          {options.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <button type="button" onClick={addStation} disabled={!choice}>
          Add station
        </button>
      </div>

      {saved.length === 0 ? (
        <div className="empty-state"><span>Start</span><p>No stations saved yet. Choose your first station above.</p></div>
      ) : (
        <>
          {/* Only shown on phones, where the tickets become a swipeable row */}
          <div className="mobile-ticket-guide" aria-hidden="true">
            <span>{saved.length} saved {saved.length === 1 ? "station" : "stations"}</span>
            <span>Swipe to browse →</span>
          </div>
          <div className="commute-list">
          {saved.map((station, stationIndex) => {
            const list = arrivals[station.id];
            const groups = list ? groupArrivals(list, now) : [];
            const ticketNumber = String(stationIndex + 1).padStart(2, "0"); // 1 -> "01"
            return (
              <article key={station.id} className="commute-card">
                {/* Coloured ticket stub on the left */}
                <div className="ticket-stub" aria-hidden="true">
                  <span>MBTA</span>
                  <b>{ticketNumber}</b>
                  <small>Live<br />board</small>
                </div>
                <header className="commute-card-header">
                  <div className="station-title">
                    <div>
                      <span className="station-code">Saved station</span>
                      <h3>{station.name}</h3>
                    </div>
                  </div>
                  <button type="button" onClick={() => removeStation(station.id)} aria-label={`Remove ${station.name}`}>
                    Remove
                  </button>
                </header>

                {!list ? (
                  <p className="status">Loading…</p>
                ) : groups.length === 0 ? (
                  <p className="status">No upcoming trains predicted.</p>
                ) : (
                  <ul className="arrival-list">
                    {groups.map((g) => (
                      <li key={`${g.routeId}|${g.headsign}`} className="arrival-row">
                        <span className="route-tag" style={{ backgroundColor: routeColor(g.routeId) }}>
                          {g.routeId.replace("-", " ")}
                        </span>
                        <span className="arrival-headsign">→ {g.headsign}</span>
                        <span className="arrival-times">
                          {g.times.map((t) => formatCountdown(t - now)).join(" · ")}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                <footer className="station-ticket-footer">
                  <span><i /> Live station feed</span>
                  <b>{station.id}</b>
                </footer>
              </article>
            );
          })}
          </div>
        </>
      )}
    </section>
  );
}