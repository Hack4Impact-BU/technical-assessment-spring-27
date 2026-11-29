import { ROUTES, alertVersions, dedupe, gapSince, rawCutoff, vehicleObservations } from './rules'
import { LIVE_LOOKBACK_MS, LIVE_WINDOW_MS, liveGaps } from './live'
import { apply, decodeReports, encodeReports, parseState, type CollectorState } from './state'

// EnRoute's collector (Sprint 6, DEC-012/DEC-013): records MBTA subway observations every
// minute, whether or not anyone has the site open, and serves a status summary to the site.

export interface Env {
  DB: D1Database
  /** Optional MBTA API key, set as a Cloudflare secret; never in the repo or the browser. */
  MBTA_API_KEY?: string
  /** Overridable for tests (a local stand-in API); production uses the real MBTA API. */
  MBTA_BASE_URL?: string
}

/** Health thresholds for /status: one missed run is fine, five means collection is down. */
const DEGRADED_AFTER_MS = 2.5 * 60_000
const DOWN_AFTER_MS = 5 * 60_000

async function mbta(env: Env, path: string): Promise<{ data?: unknown[] }> {
  const base = env.MBTA_BASE_URL || 'https://api-v3.mbta.com'
  const headers: Record<string, string> = { Accept: 'application/vnd.api+json' }
  if (env.MBTA_API_KEY) headers['x-api-key'] = env.MBTA_API_KEY
  const response = await fetch(`${base}${path}`, { headers })
  if (!response.ok) throw new Error(`MBTA ${path.split('?')[0]} returned HTTP ${response.status}`)
  const body = (await response.json()) as { data?: unknown[] }
  if (!Array.isArray(body.data)) throw new Error(`MBTA ${path.split('?')[0]} sent no data`)
  return body
}

async function meta(db: D1Database, key: string): Promise<number | null> {
  const row = await db.prepare('SELECT value FROM meta WHERE key = ?').bind(key).first<{ value: number }>()
  return row?.value ?? null
}

function setMeta(db: D1Database, key: string, value: number) {
  return db
    .prepare('INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
    .bind(key, value)
}

/**
 * The state the last run left (state.ts). Rebuilt from the stored raw history of the last
 * two hours when missing or of another version (the first run after a migration), so live
 * gaps carry on rather than starting from nothing. About 120 rows read, once.
 */
async function loadState(db: D1Database, now: number): Promise<CollectorState | null> {
  const row = await db.prepare('SELECT state FROM collector_state WHERE id = 1').first<{ state: string }>()
  const state = parseState(row?.state)
  if (state) return state
  const batches = await db
    .prepare('SELECT retrieved_at, reports FROM position_batches WHERE retrieved_at > ? ORDER BY retrieved_at')
    .bind(now - LIVE_LOOKBACK_MS)
    .all<{ retrieved_at: number; reports: string }>()
  let rebuilt: CollectorState | null = null
  for (const b of batches.results ?? []) {
    rebuilt = apply(rebuilt, decodeReports(b.reports, b.retrieved_at), b.retrieved_at).state
  }
  return rebuilt
}

/**
 * One collection run. A failure is logged and leaves last_success_at alone, so the next
 * good run records the gap (08, F9: "retry or record gap; never fabricate").
 */
export async function collect(
  env: Env,
  now: number,
): Promise<{ ok: boolean; error?: string; rowsWritten?: number }> {
  const db = env.DB
  const run = await db
    .prepare('INSERT INTO runs (started_at) VALUES (?) RETURNING id')
    .bind(now)
    .first<{ id: number }>()
  try {
    const routes = ROUTES.join(',')
    const [vehiclesDoc, alertsDoc] = await Promise.all([
      mbta(env, `/vehicles?filter[route]=${routes}`),
      mbta(env, `/alerts?filter[route]=${routes}`),
    ])
    const retrievedAt = Date.now()
    const observations = dedupe(vehicleObservations(vehiclesDoc as never, retrievedAt))
    const alerts = alertVersions(alertsDoc as never, retrievedAt)

    const [lastSuccess, stored] = await Promise.all([meta(db, 'last_success_at'), loadState(db, now)])
    const gap = gapSince(lastSuccess, now)
    // Timed against the run, like last_success_at, which this run sets to the same value.
    const { state, fresh } = apply(stored, observations, now)

    // A few rows per run, whatever the number of trains (DEC-064): the free D1 plan allows
    // 100,000 rows written a day, and one row per report used about 180,000.
    const statements = [
      // H2: only reports not seen before, as one row for the run.
      ...(fresh.length
        ? [
            db
              .prepare('INSERT OR IGNORE INTO position_batches (retrieved_at, reports) VALUES (?, ?)')
              .bind(retrievedAt, encodeReports(fresh)),
          ]
        : []),
      // H4 and live gaps: the state, in which current positions only move forward.
      db
        .prepare(
          `INSERT INTO collector_state (id, as_of, state) VALUES (1, ?, ?)
           ON CONFLICT(id) DO UPDATE SET as_of = excluded.as_of, state = excluded.state`,
        )
        .bind(state.asOf, JSON.stringify(state)),
      ...alerts.map((a) =>
        db
          .prepare(
            `INSERT OR IGNORE INTO alert_versions
               (alert_id, updated_at, retrieved_at, effect, severity, lifecycle, header, routes)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          )
          .bind(a.alertId, a.updatedAt, a.retrievedAt, a.effect, a.severity, a.lifecycle, a.header, a.routes),
      ),
      // H3: one gap per outage, written by the run that ends it.
      ...(gap ? [db.prepare('INSERT OR IGNORE INTO gaps (start_at, end_at) VALUES (?, ?)').bind(gap.start, gap.end)] : []),
      db.prepare("INSERT OR IGNORE INTO meta (key, value) VALUES ('collecting_since', ?)").bind(now),
      setMeta(db, 'last_success_at', now),
      // H5: raw positions older than 14 days go; events, gaps and runs stay.
      db.prepare('DELETE FROM position_batches WHERE retrieved_at < ?').bind(rawCutoff(now)),
      db
        .prepare('UPDATE runs SET finished_at = ?, ok = 1, vehicles = ?, alerts = ? WHERE id = ?')
        .bind(Date.now(), observations.length, alerts.length, run?.id ?? -1),
    ]
    const results = await db.batch(statements)
    // Rows this run wrote (D1's own count), for `wrangler tail` and the budget (10, s15).
    const written = results.reduce((n, r) => n + (r.meta?.rows_written ?? 0), 0)
    console.log(`run ok: ${observations.length} trains, ${fresh.length} new reports, ${written} rows written`)
    return { ok: true, rowsWritten: written }
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e)
    await db
      .prepare('UPDATE runs SET finished_at = ?, ok = 0, error = ? WHERE id = ?')
      .bind(Date.now(), error.slice(0, 500), run?.id ?? -1)
      .run()
    return { ok: false, error }
  }
}

/** What the site and a health check need to know about collection (H6, H8). */
export async function status(db: D1Database, now: number) {
  const dayAgo = now - 24 * 3600_000
  const [since, lastSuccess, lastRun, runs, gaps, raw] = await Promise.all([
    meta(db, 'collecting_since'),
    meta(db, 'last_success_at'),
    db.prepare('SELECT started_at, ok, error FROM runs ORDER BY id DESC LIMIT 1').first<{ started_at: number; ok: number; error: string | null }>(),
    db
      .prepare('SELECT COUNT(*) AS total, SUM(ok) AS ok FROM runs WHERE started_at >= ?')
      .bind(dayAgo)
      .first<{ total: number; ok: number | null }>(),
    db.prepare('SELECT start_at, end_at FROM gaps ORDER BY start_at DESC LIMIT 20').all<{ start_at: number; end_at: number }>(),
    // The oldest raw history kept: one row read, where counting reports read them all.
    db.prepare('SELECT MIN(retrieved_at) AS since FROM position_batches').first<{ since: number | null }>(),
  ])
  const quiet = lastSuccess === null ? Infinity : now - lastSuccess
  return {
    health: quiet > DOWN_AFTER_MS ? 'down' : quiet > DEGRADED_AFTER_MS ? 'degraded' : 'ok',
    collectingSince: since,
    lastSuccessAt: lastSuccess,
    lastRun: lastRun ? { at: lastRun.started_at, ok: lastRun.ok === 1, error: lastRun.error } : null,
    last24h: { runs: runs?.total ?? 0, successful: runs?.ok ?? 0 },
    gaps: (gaps.results ?? []).map((g) => ({ start: g.start_at, end: g.end_at })),
    rawSince: raw?.since ?? null,
  }
}

/**
 * Baselines from public MBTA history (Sprint 7, DEC-059), always with their source (B6).
 * Null when none have been imported, so the site can say so rather than guess.
 */
export async function baselines(db: D1Database) {
  const source = await db
    .prepare('SELECT source, from_date, to_date, days, events, imported_at FROM baseline_source WHERE id = 1')
    .first<{ source: string; from_date: number; to_date: number; days: number; events: number; imported_at: number }>()
  if (!source) return null
  const [headways, trains] = await Promise.all([
    db
      .prepare(
        'SELECT line, direction_id, day_type, hour, samples, median_seconds, p90_seconds, scheduled_median_seconds, reliable_share, mean_seconds, wait_seconds FROM baseline_headways',
      )
      .all(),
    db.prepare('SELECT line, day_type, hour, typical_trains, days FROM baseline_trains').all(),
  ])
  return {
    source: {
      name: source.source,
      fromDate: source.from_date,
      toDate: source.to_date,
      days: source.days,
      events: source.events,
      importedAt: source.imported_at,
    },
    headways: headways.results,
    trains: trains.results,
  }
}

/**
 * Live gaps between trains over the last 30 minutes (step e, DEC-062), from the state the
 * last successful run left: timed against that run, not the clock, so if collection stops,
 * gaps do not grow on their own. One row read. Null before the first run.
 */
export async function liveHeadways(db: D1Database) {
  const row = await db.prepare('SELECT state FROM collector_state WHERE id = 1').first<{ state: string }>()
  const state = parseState(row?.state)
  if (!state) return null
  return {
    asOf: state.asOf,
    windowMinutes: LIVE_WINDOW_MS / 60_000,
    lines: liveGaps(state.arrivals, state.asOf),
  }
}

/**
 * Per Worker instance, each answer is worked out at most once per period, however many
 * readers. Instances are separate, so this bounds rather than fixes the reads (10, s15).
 */
const memo = new Map<string, { at: number; body: unknown }>()
async function cached<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  const hit = memo.get(key)
  if (hit && Date.now() - hit.at < ttlMs) return hit.body as T
  const body = await load()
  memo.set(key, { at: Date.now(), body })
  return body
}

const CORS = { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json' }

export default {
  async scheduled(_event: ScheduledController, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil(collect(env, Date.now()))
  },

  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    if (request.method === 'GET' && url.pathname === '/status') {
      const body = await cached('status', 30_000, () => status(env.DB, Date.now()))
      return new Response(JSON.stringify(body), {
        headers: { ...CORS, 'Cache-Control': 'public, max-age=30' },
      })
    }
    if (request.method === 'GET' && url.pathname === '/baselines') {
      // Baselines change only on import: cache for an hour.
      const body = await cached('baselines', 3600_000, () => baselines(env.DB))
      return new Response(JSON.stringify(body), {
        status: body ? 200 : 404,
        headers: { ...CORS, 'Cache-Control': 'public, max-age=3600' },
      })
    }
    if (request.method === 'GET' && url.pathname === '/live-headways') {
      // New data arrives every minute.
      const body = await cached('live', 30_000, () => liveHeadways(env.DB))
      return new Response(JSON.stringify(body), {
        status: body ? 200 : 404,
        headers: { ...CORS, 'Cache-Control': 'public, max-age=60' },
      })
    }
    return new Response(JSON.stringify({ error: 'Not found' }), { status: 404, headers: CORS })
  },
}
