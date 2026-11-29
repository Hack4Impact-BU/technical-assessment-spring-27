import { chaosLabel, useTransit } from '../context/TransitContext'

export default function Header() {
  const { score, alerts, vehicles } = useTransit()
  const hasData = alerts.length > 0 || vehicles.length > 0

  return (
    <header className="header">
      <div className="brand">
        <div className="logo" aria-hidden="true">T</div>
        <div>
          <h1>
            Chaos <span>Meter</span>
          </h1>
          <p className="tagline">
            Is your train two minutes away or stuck in a tunnel forever? Every MBTA subway train and Silver Line bus, live.
          </p>
        </div>
      </div>

      <div className="meter" title="Calculated from how many active service alerts there are and how severe they are">
        <div className="meter-top">
          <span className="meter-label">System chaos</span>
          <span className="meter-value">{hasData ? score : '--'}</span>
        </div>
        <div className="meter-track">
          <div className="meter-fill" style={{ width: `${hasData ? Math.max(score, 3) : 0}%` }} />
        </div>
        <span className="meter-caption">{hasData ? chaosLabel(score) : 'Reading the tea leaves…'}</span>
      </div>
    </header>
  )
}
