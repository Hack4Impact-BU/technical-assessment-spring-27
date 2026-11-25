// App.tsx — wires everything together:
//   ThemeProvider   → light/dark theme for the whole app
//   TransitProvider → shared live MBTA data + filters
//   BrowserRouter   → client-side routing (URL changes without page reloads = SPA)
//
// Every route sits inside <Layout>, which renders the header/nav/filters and an <Outlet/>
// where the matching page appears.

import { lazy, Suspense, type ReactNode } from 'react'
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { ThemeProvider } from './context/ThemeProvider'
import { TransitProvider } from './context/TransitProvider'

// Code splitting: lazy() loads each page's code only when you first visit it.
// The map library (Leaflet) and chart library (Recharts) are big, so a visitor who
// only opens Alerts never downloads them. .then(m => ({ default: … })) adapts our
// named exports to the default export that lazy() expects.
const MapPage = lazy(() => import('./pages/MapPage').then((m) => ({ default: m.MapPage })))
const AlertsPage = lazy(() => import('./pages/AlertsPage').then((m) => ({ default: m.AlertsPage })))
const AnalyticsPage = lazy(() => import('./pages/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage })))
const CommutePage = lazy(() => import('./pages/CommutePage').then((m) => ({ default: m.CommutePage })))

/** While a lazy page's code downloads, <Suspense> shows this fallback. */
function Page({ children }: { children: ReactNode }) {
  return <Suspense fallback={<p className="empty">Loading…</p>}>{children}</Suspense>
}

function NotFound() {
  return (
    <p className="empty card">
      This stop doesn't exist (much like reliable Green Line service). <Link to="/">Back to the map →</Link>
    </p>
  )
}

function App() {
  return (
    <ThemeProvider>
      <TransitProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<Page><MapPage /></Page>} />
              <Route path="alerts" element={<Page><AlertsPage /></Page>} />
              <Route path="analytics" element={<Page><AnalyticsPage /></Page>} />
              <Route path="commute" element={<Page><CommutePage /></Page>} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </TransitProvider>
    </ThemeProvider>
  )
}

export default App
