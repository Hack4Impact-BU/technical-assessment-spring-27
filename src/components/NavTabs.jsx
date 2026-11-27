import { NavLink } from 'react-router-dom'
import { useTransit } from '../context/TransitContext'

export default function NavTabs() {
  const { filteredVehicles, filteredAlerts } = useTransit()
  const tabs = [
    { to: '/', label: 'Live Map', count: filteredVehicles.length },
    { to: '/alerts', label: 'Service Alerts', count: filteredAlerts.length },
    { to: '/analytics', label: 'Line Analytics' },
  ]

  return (
    <nav className="tabs" aria-label="Views">
      {tabs.map((t) => (
        <NavLink key={t.to} to={t.to} end className={({ isActive }) => `tab${isActive ? ' active' : ''}`}>
          {t.label}
          {t.count != null && <span className="tab-count">{t.count}</span>}
        </NavLink>
      ))}
    </nav>
  )
}
