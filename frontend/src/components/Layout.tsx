// Layout.tsx — the frame shared by every view (same idea as Nico's Dawn2Dusk layout.jsx).
// React Router renders the current page wherever <Outlet /> is placed.

import { Suspense } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { HAS_API_KEY } from '../api/mbta'
import { useTransit } from '../context/transit'
import { LineFilters, LiveControls } from './Controls'
import { GreenLineBanner } from './GreenLineBanner'
import { Header } from './Header'
import { Navbar } from './Navbar'

export function Layout() {
  const { pathname } = useLocation()
  const { errors } = useTransit()

  return (
    <div className="app">
      <Header />
      <GreenLineBanner />
      <div className="toolbar">
        <Navbar />
        <LiveControls />
      </div>
      {/* Line filters don't apply to My Commute, so hide them there. */}
      {pathname !== '/commute' && <LineFilters />}
      {errors.length > 0 && <div className="error-banner" role="alert">{errors.join(' · ')}</div>}

      {/* key={pathname} remounts <main> on every tab change, which replays its fade-in animation.
          <Suspense> shows "Loading…" while a lazy page's code downloads (see App.tsx). */}
      <main key={pathname} className="page">
        <Suspense fallback={<p className="empty">Loading…</p>}>
          <Outlet />
        </Suspense>
      </main>

      <footer className="footer">
        Data: <a href="https://www.mbta.com/developers/v3-api">MBTA V3 API</a>
        {HAS_API_KEY ? '' : ' (no API key: polling instead of streaming)'} · Built for the Hack4Impact BU Impact Team
        technical assessment
      </footer>
    </div>
  )
}
