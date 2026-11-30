import { usePredictions } from '../hooks/usePredictions'
import { getLineColor } from '../lines'

const MAX_DEPARTURES = 6

function formatCountdown(prediction, now) {
  if (prediction.status) return prediction.status
  const seconds = Math.round((prediction.time - now) / 1000)
  if (seconds <= 30) return 'Arriving'
  return `${Math.max(1, Math.floor(seconds / 60))} min`
}

function CommuteCard({ stationId, stationName, autoRefresh, now, onRemove }) {
  const { predictions, error, loaded } = usePredictions(stationId, autoRefresh)

  // Hide trains that already left (allowing 30 seconds of slack).
  const upcoming = predictions
    .filter((p) => p.time > now - 30000)
    .slice(0, MAX_DEPARTURES)

  return (
    <article className="commute-card">
      <div className="commute-card-header">
        <h3>{stationName}</h3>
        <button className="remove-button" onClick={onRemove} aria-label={`Remove ${stationName}`}>
          ✕
        </button>
      </div>

      {error && <p className="error">Couldn't load arrivals: {error}</p>}
      {!loaded && <p className="commute-muted">Loading arrivals…</p>}
      {loaded && !error && upcoming.length === 0 && (
        <p className="commute-muted">No trains predicted right now.</p>
      )}

      <ul className="departure-list">
        {upcoming.map((p) => (
          <li key={p.id} className="departure" style={{ '--line-color': getLineColor(p.routeId) }}>
            <span className="departure-line">{p.lineName}</span>
            <span className="departure-headsign">→ {p.headsign}</span>
            <span className="departure-time">{formatCountdown(p, now)}</span>
          </li>
        ))}
      </ul>
    </article>
  )
}

export default CommuteCard
