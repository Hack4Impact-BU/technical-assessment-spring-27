// Header.tsx — logo, catchy title + description, overall "system chaos", and the theme toggle.

import { useTransit } from '../context/transit'
import { useTheme } from '../hooks/useTheme'
import { chaosLevel, chaosScore } from '../lib/chaos'
import { LINES } from '../lib/lines'
import { Icon } from './Icons'

const RAIL_LINES = LINES.filter((l) => l.id !== 'Bus')

export function Header() {
  const { theme, toggleTheme } = useTheme()
  const { alerts } = useTransit()

  // System chaos = average Chaos Score across all rail lines.
  const systemScore = Math.round(RAIL_LINES.reduce((sum, l) => sum + chaosScore(alerts, l.id), 0) / RAIL_LINES.length)
  const level = chaosLevel(systemScore)

  return (
    <header className="header">
      <div className="brand">
        <img className="brand-logo" src="/favicon.svg" alt="" width={48} height={48} />
        <div>
          <h1 className="brand-title">Chaos Meter</h1>
          <p className="brand-tagline">
            Live MBTA tracking for Bostonians who've accepted that "Green Line delays" is a personality trait.
          </p>
        </div>
      </div>

      <div className="header-actions">
        <div className="system-chaos" style={{ borderColor: level.color }} title="Average Chaos Score across rail lines">
          <span className="system-chaos-label">System chaos</span>
          <span className="system-chaos-value" style={{ color: level.color }}>
            {systemScore} · {level.label}
          </span>
        </div>
        <button className="icon-button" onClick={toggleTheme} aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}>
          <Icon name={theme === 'light' ? 'moon' : 'sun'} />
        </button>
      </div>
    </header>
  )
}
