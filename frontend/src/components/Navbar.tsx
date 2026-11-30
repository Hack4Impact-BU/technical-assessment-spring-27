// Navbar.tsx — switches between the four views WITHOUT reloading the page.
// <NavLink> (React Router) changes the URL with the browser's History API, React Router renders the
// matching page, and NavLink adds class "active" to the current tab. On phones, CSS turns this
// into a fixed bottom tab bar.

import { NavLink } from 'react-router-dom'
import { useTransit } from '../context/transit'
import { Icon } from './Icons'

const TABS = [
  { to: '/', label: 'Live Map', icon: 'map' },
  { to: '/alerts', label: 'Alerts', icon: 'alert' },
  { to: '/analytics', label: 'Analytics', icon: 'chart' },
  { to: '/commute', label: 'My Commute', icon: 'star' },
] as const // "as const" keeps the icon names as exact strings so they type-check against Icon

export function Navbar() {
  const { visibleAlerts } = useTransit()
  return (
    <nav className="navbar" aria-label="Views">
      {TABS.map((tab) => (
        <NavLink key={tab.to} to={tab.to} end className="nav-tab">
          <Icon name={tab.icon} />
          <span>{tab.label}</span>
          {tab.to === '/alerts' && visibleAlerts.length > 0 && <span className="nav-badge">{visibleAlerts.length}</span>}
        </NavLink>
      ))}
    </nav>
  )
}
