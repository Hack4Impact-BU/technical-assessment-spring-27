// Layout.tsx — the frame shared by every view (same pattern as Nico's Dawn2Dusk layout.jsx).
// React Router renders the current page wherever <Outlet /> is placed.

import { Outlet, useLocation } from 'react-router-dom'
import { HAS_API_KEY } from '../api/mbta'
import { useTransit } from '../context/transit'
import { FilterBar } from './FilterBar'
import { GreenLineBanner } from './GreenLineBanner'
import { Header } from './Header'
import { Navbar } from './Navbar'

export function Layout() {
  const location = useLocation()
  const { errors } = useTransit()

  return (
    <div className="app">
      <Header />
      <GreenLineBanner />
      <Navbar />
      <FilterBar compact={location.pathname === '/commute'} />

      {errors.length > 0 && (
        <div className="error-banner" role="alert">
          {errors.join(' · ')}
        </div>
      )}

      {/* key={pathname} makes React remount <main> on every tab change, replaying the fade-in animation. */}
      <main key={location.pathname} className="page">
        <Outlet />
      </main>

      <footer className="footer">
        Data: <a href="https://www.mbta.com/developers/v3-api">MBTA V3 API</a>
        {HAS_API_KEY ? '' : ' (no API key, so using polling instead of streaming)'} · Built for the Hack4Impact BU
        Impact Team technical assessment
      </footer>
    </div>
  )
}
