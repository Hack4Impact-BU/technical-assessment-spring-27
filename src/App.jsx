import { Outlet, useLocation } from 'react-router-dom'
import Header from './components/Header'
import NavTabs from './components/NavTabs'
import ControlBar from './components/ControlBar'

export default function App() {
  const location = useLocation()
  return (
    <div className="app">
      <Header />
      <div className="toolbar">
        <NavTabs />
        <ControlBar />
      </div>
      {/* key forces the fade-in animation to replay on each view change */}
      <main className="view" key={location.pathname}>
        <Outlet />
      </main>
    </div>
  )
}
