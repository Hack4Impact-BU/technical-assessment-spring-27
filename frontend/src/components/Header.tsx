// Header.tsx — logo, catchy title + description, overall system chaos, and the theme toggle.

import { useMemo } from 'react'
import { useTheme } from '../context/theme'
import { useTransit } from '../context/transit'
import { chaosLevel, chaosScore } from '../lib/chaos'
import { LINES } from '../lib/lines'
import { MoonIcon, SunIcon } from './Icons'

export function Header() {
  const { theme, toggleTheme } = useTheme()
  const { alerts } = useTransit()

  // "System chaos" = average chaos score across the rail lines (buses excluded).
  const systemScore = useMemo(() => {
    const rail = LINES.filter((l) => l.id !== 'Bus')
    const total = rail.reduce((sum, l) => sum + chaosScore(alerts, l.id), 0)
    return Math.round(total / rail.length)
  }, [alerts])
  const level = chaosLevel(systemScore)

  return (
    <header className="header">
      <div className="brand">
        <img className="brand-logo" src="/favicon.svg" alt="" width={44} height={44} />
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
        <button
          className="icon-button"
          onClick={toggleTheme}
          aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
          title="Toggle theme"
        >
          {theme === 'light' ? <MoonIcon /> : <SunIcon />}
        </button>
      </div>
    </header>
  )
}
