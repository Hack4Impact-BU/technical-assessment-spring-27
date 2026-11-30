import { useLayoutEffect, useRef } from 'react'
import { NavLink, useLocation } from 'react-router'

// Each tab is a "station" on a little T line, with its own line color.
const STATIONS = [
  { to: '/', label: 'Live Map', color: '#DA291C' },
  { to: '/alerts', label: 'Alerts', color: '#ED8B00' },
  { to: '/analytics', label: 'Analytics', color: '#003DA5' },
  { to: '/commute', label: 'My Commute', color: '#00843D' },
]

function getActiveIndex(pathname) {
  return STATIONS.findIndex((station) =>
    station.to === '/' ? pathname === '/' : pathname.startsWith(station.to)
  )
}

function TrainNav() {
  const { pathname } = useLocation()
  const navRef = useRef(null)
  const activeIndex = getActiveIndex(pathname)
  const activeColor = STATIONS[activeIndex]?.color ?? 'transparent'

  // Move the train under the active tab. Positions come from the real link
  // sizes, so this re-runs whenever the nav resizes (window resize, fonts loading).
  useLayoutEffect(() => {
    const nav = navRef.current
    if (!nav) return

    function placeTrain() {
      const link = nav.querySelectorAll('a')[activeIndex]
      if (!link) return
      const center = link.offsetLeft + link.offsetWidth / 2
      nav.style.setProperty('--train-x', `${center}px`)
    }

    placeTrain()
    const observer = new ResizeObserver(placeTrain)
    observer.observe(nav)
    return () => observer.disconnect()
  }, [activeIndex])

  return (
    <nav
      ref={navRef}
      className="train-nav"
      style={{ '--train-color': activeColor }}
      data-has-active={activeIndex !== -1}
    >
      {STATIONS.map((station) => (
        <NavLink
          key={station.to}
          to={station.to}
          end={station.to === '/'}
          style={{ '--station-color': station.color }}
        >
          {station.label}
        </NavLink>
      ))}

      <span className="train-track" aria-hidden="true" />
      <svg className="train" viewBox="0 0 46 20" aria-hidden="true">
        <rect className="train-body" x="1" y="1" width="44" height="14" rx="5" />
        <rect className="train-window" x="5" y="4" width="7" height="5" rx="1.5" />
        <rect className="train-window" x="15" y="4" width="7" height="5" rx="1.5" />
        <rect className="train-window" x="25" y="4" width="7" height="5" rx="1.5" />
        <rect className="train-window" x="35" y="4" width="6" height="5" rx="1.5" />
        <circle className="train-wheel" cx="11" cy="16.5" r="2.5" />
        <circle className="train-wheel" cx="35" cy="16.5" r="2.5" />
      </svg>
    </nav>
  )
}

export default TrainNav
