// App.tsx — wires everything together:
//   TransitProvider → shared live MBTA data + filters for every page
//   BrowserRouter   → client-side routing (the URL changes without page reloads = SPA)
// Every route sits inside <Layout>, which draws the header/nav/filters plus an <Outlet/> for the page.

import { lazy } from 'react'
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { TransitProvider } from './context/TransitProvider'

// Code splitting: lazy() downloads a page's code the first time it's visited. The map (Leaflet)
// and chart (Recharts) libraries are big, so e.g. someone who only opens Alerts never downloads them.
const MapPage = lazy(() => import('./pages/MapPage'))
const AlertsPage = lazy(() => import('./pages/AlertsPage'))
const AnalyticsPage = lazy(() => import('./pages/AnalyticsPage'))
const CommutePage = lazy(() => import('./pages/CommutePage'))

export default function App() {
  return (
    <TransitProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<MapPage />} />
            <Route path="alerts" element={<AlertsPage />} />
            <Route path="analytics" element={<AnalyticsPage />} />
            <Route path="commute" element={<CommutePage />} />
            <Route
              path="*"
              element={<p className="empty card">This stop doesn't exist (much like reliable Green Line service). <Link to="/">Back to the map →</Link></p>}
            />
          </Route>
        </Routes>
      </BrowserRouter>
    </TransitProvider>
  )
}
