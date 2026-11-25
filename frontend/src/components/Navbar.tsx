// Navbar.tsx — switches between the four views WITHOUT reloading the page.
// <NavLink> (from React Router) changes the URL using the browser's History API and
// tells React to render a different page. It also adds class "active" to the current tab.
// On phones, CSS turns this into a fixed bottom tab bar.

import { NavLink } from 'react-router-dom'
import { useTransit } from '../context/transit'
import { AlertIcon, ChartIcon, MapIcon, StarIcon } from './Icons'

export function Navbar() {
  const { visibleAlerts } = useTransit()

  const tabs = [
    { to: '/', label: 'Live Map', icon: <MapIcon /> },
    { to: '/alerts', label: 'Alerts', icon: <AlertIcon />, badge: visibleAlerts.length },
    { to: '/analytics', label: 'Analytics', icon: <ChartIcon /> },
    { to: '/commute', label: 'My Commute', icon: <StarIcon /> },
  ]

  return (
    <nav className="navbar" aria-label="Views">
      {tabs.map((tab) => (
        <NavLink key={tab.to} to={tab.to} end className="nav-tab">
          {tab.icon}
          <span>{tab.label}</span>
          {tab.badge ? <span className="nav-badge">{tab.badge}</span> : null}
        </NavLink>
      ))}
    </nav>
  )
}
