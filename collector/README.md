# collector/

EnRoute's collector (Sprint 6): a Cloudflare Worker that records MBTA subway observations **every minute, whether or not anyone has the site open** (DEC-012), into a Cloudflare D1 database. It is deployed separately from the site in `web/`, so a collector problem can never break the site.

| File                          | What it does                                                                                                                                                                        |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/rules.ts`                | The rules, as plain functions with tests: parsing positions and alert versions, duplicate keys, "only if newer", when a gap is due, the 14-day retention cut-off.                   |
| `src/state.ts`                | The collector's state, advanced by each run (DEC-064): which reports are new, each vehicle's current state, and two hours of arrivals for live gaps.                                |
| `src/worker.ts`               | The Worker. Every minute (`scheduled`) it runs one collection; `GET /status` returns collecting-since, last run, last success, run counts for 24 h, recent gaps and overall health. |
| `migrations/0001_history.sql` | The tables: `runs`, `vehicle_obs` (raw, 14 days), `vehicle_current`, `alert_versions`, `gaps`, `meta`. The first two are replaced by 0004 and dropped by 0005.                     |
| `migrations/0004_batched_history.sql` | `position_batches` (raw, one row per run, 14 days), the `position_reports` view, `collector_state`; moves the raw rows across.                                              |
| `migrations/0005_drop_row_history.sql` | Drops `vehicle_obs` and `vehicle_current`.                                                                                                                                 |
| `wrangler.toml`               | Worker name, the every-minute schedule and the database binding.                                                                                                                    |

**Rules (planning files 07 and 08)**

- **A few rows per run** (DEC-064): the free D1 plan allows 100,000 rows written a day, and one row per train report used about 180,000. Each run writes one `position_batches` row with its new reports, the `collector_state` row, its `runs` row and `last_success_at`: about 7 rows, 10,000 a day.
- Every record keeps its **source time** (`updated_at`) and **retrieval time** (the batch's key).
- Duplicates are stored once: a report is new only if its source time is not among the vehicle's last 10, so fetching or replaying it again stores nothing.
- An older report is kept as history but never replaces a vehicle's current state.
- Live gaps never span a collection gap: after one, arrivals start again.
- A failed run is logged and leaves `last_success_at` alone; the next good run records one **gap** from the last success to now. Gaps are never filled in.
- Raw positions are deleted after 14 days; runs, gaps and alert versions are kept.

**Commands** (run in this folder)

```sh
npm test                                            # rules
npx wrangler d1 migrations apply enroute-history --local
npx wrangler dev --test-scheduled                   # then GET /__scheduled to run once, /status to read
npx wrangler deploy                                 # after `wrangler login` and creating the database
npx wrangler secret put MBTA_API_KEY                # the key is typed at the prompt, never committed
```

**Baselines from MBTA history (Sprint 7)**

| File                                 | What it does                                                                                                                                                |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/baselines.ts`                   | The rules, with tests: reading LAMP rows, day types, typical and 90th-percentile gaps, reliability (within 2 minutes of schedule), typical trains mid-hour. |
| `src/live.ts`                        | Live gaps between trains at each stop over the last 30 minutes, from the collector's own positions, measured as the baselines are (step e, DEC-062).        |
| `scripts/import-lamp.ts`             | Downloads the last N days of LAMP (cached in `.lamp-cache/`) and writes `baselines.sql`, which replaces all baselines.                                      |
| `migrations/0002_baselines.sql`      | `baseline_headways`, `baseline_trains`, `baseline_source`.                                                                                                  |
| `migrations/0003_wait_baselines.sql` | Mean gap and expected wait per slot; an index on `vehicle_obs (updated_at)`, no longer used (0005 drops it with the table).                                 |

`GET /baselines` returns the source and all summaries (cached an hour).

`GET /live-headways` returns, per line and direction, the gaps between trains that ended in the last 30 minutes and how long each stop has waited since its last train, timed against the last successful collection. It reads one row, the state. The site turns these into the experimental Chaos Score (`web/src/domain/chaos.ts`).

A trip is timed at a stop by the first report naming it, once per pass: the two cars of a coupled train or a Green-B / Green-C label flip at one stop are one arrival, and a trip id the MBTA reuses for a second run (a stop it has not named for 10 minutes) is timed again, except that run's first stop.

Both sides measure gaps the same way: passenger platforms only (terminal tracks such as `Alewife-01` each see every other train), never a trip's first stop (layover), and each gap capped at 3 times the usual 90th-percentile gap before the expected wait, E[H²] / 2E[H], is worked out. The import takes finished service days only.

```sh
node scripts/import-lamp.ts 56                                     # 8 weeks
npx wrangler d1 execute enroute-history --remote --file baselines.sql
```
