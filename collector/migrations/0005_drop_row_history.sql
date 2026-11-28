-- DEC-064, applied once the batched collector is running: anything the old collector
-- wrote after 0004 is moved over too, then the per-report tables go. vehicle_current's
-- contents now live in collector_state; vehicle_obs's in position_batches.
INSERT OR IGNORE INTO position_batches (retrieved_at, reports)
SELECT retrieved_at,
       json_group_array(json_array(vehicle_id, updated_at, route_id, direction_id, trip_id,
                                   stop_id, lat, lon, bearing, status))
FROM (SELECT * FROM vehicle_obs ORDER BY retrieved_at, updated_at)
GROUP BY retrieved_at;

DROP TABLE vehicle_current;
DROP TABLE vehicle_obs;
