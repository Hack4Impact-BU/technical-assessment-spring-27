-- DEC-064: the free D1 plan allows 100,000 rows written a day, and one row (plus four
-- index entries) per train report wrote about 180,000. Raw history becomes one row per
-- run holding that run's new reports; each vehicle's current state and the arrival times
-- behind live gaps move into a single state row the run replaces.

-- One row per run that heard anything new: its reports as a JSON array of
-- [vehicle_id, updated_at, route_id, direction_id, trip_id, stop_id, lat, lon, bearing, status].
-- Kept 14 days, like the raw rows before.
CREATE TABLE position_batches (
  retrieved_at INTEGER PRIMARY KEY,
  reports TEXT NOT NULL
);

-- The collector's working state (collector/src/state.ts): one row, replaced every run.
CREATE TABLE collector_state (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  as_of INTEGER NOT NULL,
  state TEXT NOT NULL
);

-- The reports as rows again, for ad-hoc queries. It reads every batch it touches.
CREATE VIEW position_reports AS
SELECT
  b.retrieved_at,
  r.value ->> 0 AS vehicle_id,
  r.value ->> 1 AS updated_at,
  r.value ->> 2 AS route_id,
  r.value ->> 3 AS direction_id,
  r.value ->> 4 AS trip_id,
  r.value ->> 5 AS stop_id,
  r.value ->> 6 AS lat,
  r.value ->> 7 AS lon,
  r.value ->> 8 AS bearing,
  r.value ->> 9 AS status
FROM position_batches b, json_each(b.reports) r;

-- Raw history so far, moved into the new form (one write per run, not per report).
INSERT OR IGNORE INTO position_batches (retrieved_at, reports)
SELECT retrieved_at,
       json_group_array(json_array(vehicle_id, updated_at, route_id, direction_id, trip_id,
                                   stop_id, lat, lon, bearing, status))
FROM (SELECT * FROM vehicle_obs ORDER BY retrieved_at, updated_at)
GROUP BY retrieved_at;
