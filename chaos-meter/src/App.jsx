import { useEffect, useState } from 'react'
import { NavLink, Route, Routes } from 'react-router'
import { useVehicles } from './hooks/useVehicles'
import { useAlerts } from './hooks/useAlerts'
import { useRouteShapes } from './hooks/useRouteShapes'
import MapView from './views/MapView'
import AlertsView from './views/AlertsView'
import AnalyticsView from './views/AnalyticsView'
import CommuteView from './views/CommuteView'

function getInitialTheme() {
  const saved = localStorage.getItem('theme')
  if (saved === 'light' || saved === 'dark') return saved
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function App() {
  const [autoRefresh, setAutoRefresh] = useState(true)
  const [theme, setTheme] = useState(getInitialTheme)

  const {
    vehicles,
    stopsById,
    routesById,
    error: vehiclesError,
    lastUpdated,
    refresh: refreshVehicles,
  } = useVehicles(autoRefresh)
  const { alerts, error: alertsError, refresh: refreshAlerts } = useAlerts(autoRefresh)
  const shapes = useRouteShapes()

  const error = vehiclesError ?? alertsError

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('theme', theme)
  }, [theme])

  function refresh() {
    refreshVehicles()
    refreshAlerts()
  }

  function toggleTheme() {
    setTheme((current) => (current === 'dark' ? 'light' : 'dark'))
  }

  return (
    <>
      <header className="app-header">
        <div className="brand">
          <h1>🚇 Chaos Meter</h1>
          <p className="tagline">Live MBTA trains, alerts, and just how messy the T is right now.</p>
        </div>

        <nav className="nav">
          <NavLink to="/" end>Live Map</NavLink>
          <NavLink to="/alerts">Alerts</NavLink>
          <NavLink to="/analytics">Analytics</NavLink>
          <NavLink to="/commute">My Commute</NavLink>
        </nav>

        <div className="controls">
          <button onClick={refresh}>Refresh now</button>
          <label>
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
            />
            Auto-refresh
          </label>
          <span>
            {lastUpdated ? `Updated ${lastUpdated.toLocaleTimeString()}` : 'Loading trains…'}
          </span>
          <button onClick={toggleTheme} aria-label="Toggle dark mode">
            {theme === 'dark' ? '☀️' : '🌙'}
          </button>
        </div>
      </header>

      {error && <p className="error">Couldn't update: {error}</p>}

      <main>
        <Routes>
          <Route
            path="/"
            element={
              <MapView
                vehicles={vehicles}
                stopsById={stopsById}
                routesById={routesById}
                shapes={shapes}
              />
            }
          />
          <Route path="/alerts" element={<AlertsView alerts={alerts} />} />
          <Route
            path="/analytics"
            element={<AnalyticsView vehicles={vehicles} alerts={alerts} />}
          />
          <Route path="/commute" element={<CommuteView autoRefresh={autoRefresh} />} />
          <Route path="*" element={<p className="view">Page not found.</p>} />
        </Routes>
      </main>
    </>
  )
}

export default App