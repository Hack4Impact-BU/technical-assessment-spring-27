// The main component. It loads the MBTA data, and shows:
//   - a black bar at the top with the title and the tabs
//   - the map, filling the rest of the screen
//   - a panel floating over the map when a tab is open
//
// Clicking a tab only changes the `view` state, so React re-draws part of the
// page without reloading the browser. That's what makes this a single page app.
import { useState, useEffect } from 'react'
import { AppBar, Toolbar, Typography, Button, Paper, Switch, FormControlLabel, Alert, Fade } from '@mui/material'
import { fetchVehicles, fetchAlerts, fetchRouteLines } from './api.js'
import MapView from './components/MapView.jsx'
import AlertsView from './components/AlertsView.jsx'
import ChartView from './components/ChartView.jsx'
import MyCommuteView from './components/MyCommuteView.jsx'
import charlieLogo from '../images/Charlie.png' // importing an image gives us its address to use in <img src>

// The tabs in the top bar. `value` is what gets saved in the `view` state.
const TABS = [
  { value: 'alerts', label: 'Service Alerts' },
  { value: 'chart', label: 'Line Analytics' },
  { value: 'commute', label: 'My Commute' },
]

function App() {
  // useState gives us a value plus a function to change it.
  // Whenever a value changes, React re-draws the page.
  const [view, setView] = useState('none')     // which tab is open ('none' = just the map)
  const [panel, setPanel] = useState('alerts') // the last tab opened (see openTab below)
  const [vehicles, setVehicles] = useState([])
  const [alerts, setAlerts] = useState([])
  const [routeLines, setRouteLines] = useState([]) // track shapes drawn on the map
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [lastUpdated, setLastUpdated] = useState('')
  const [autoRefresh, setAutoRefresh] = useState(false)

  // Runs when a tab is clicked.
  // Clicking the tab that's already open closes it, leaving just the map.
  // `panel` remembers the last tab, so the panel can fade out with its content still showing.
  function openTab(tabValue) {
    if (view === tabValue) {
      setView('none')
    } else {
      setView(tabValue)
      setPanel(tabValue)
    }
  }

  // Gets the trains and alerts, then saves them.
  async function loadData() {
    setLoading(true)
    setError('')
    try {
      // `await` waits for each request to finish before moving on
      setVehicles(await fetchVehicles())
      setAlerts(await fetchAlerts())
      setLastUpdated(new Date().toLocaleTimeString())
    } catch (err) {
      setError(err.message)
    }
    setLoading(false)
  }

  // Gets the track shapes for the map. They never change, so this only runs once.
  async function loadRouteLines() {
    try {
      setRouteLines(await fetchRouteLines())
    } catch (err) {
      setError(err.message)
    }
  }

  // Runs once, when the page first opens. The [] at the end means "only once".
  useEffect(() => {
    loadData()
    loadRouteLines()
  }, [])

  // Runs every time the auto-refresh switch changes ([autoRefresh] at the end).
  // If it's on, reload the data every 30 seconds.
  useEffect(() => {
    if (!autoRefresh) return
    const timer = setInterval(loadData, 30000) // 30000 milliseconds = 30 seconds
    // React runs the function we return here when the switch changes again, which stops the timer
    return () => clearInterval(timer)
  }, [autoRefresh])

  return (
    <div className="page">
      {/* The black bar at the top */}
      <AppBar position="static" sx={{ bgcolor: 'black' }}>
        <Toolbar>
          {/* The logo and title on the left. An equal-width empty spacer on the right
              (below the tabs) keeps the tabs exactly in the middle. */}
          <div className="side">
            <img src={charlieLogo} alt="Charlie logo" className="logo" />
            <Typography variant="h6">Where's Charlie?</Typography>
          </div>

          {/* One button per tab. The open tab gets a gray background. Click it again to close it.
              TABS.map(...) goes through the list and makes one Button for each tab.
              key gives each item a unique id, which React needs for lists.
              `a ? b : c` means: if a is true, use b, otherwise use c. */}
          <div className="tabs">
            {TABS.map((tab) => (
              <Button
                key={tab.value}
                onClick={() => openTab(tab.value)}
                sx={{ color: 'white', bgcolor: view === tab.value ? '#444' : 'transparent' }}
              >
                {tab.label}
              </Button>
            ))}
          </div>

          <div className="side" />
        </Toolbar>
      </AppBar>

      {/* Everything under the top bar */}
      <div className="map-area">
        {/* The map and its line filters are always showing */}
        <MapView vehicles={vehicles} routeLines={routeLines} />

        {/* An open tab shows as a panel floating over the left side of the map.
            MUI's Fade fades the panel in when `in` is true, and out when it's false.
            unmountOnExit removes the panel from the page once it has faded out.
            `condition && <X />` means: only show X when the condition is true. */}
        <Fade in={view !== 'none'} timeout={250} unmountOnExit>
          <Paper className="panel">
            {panel === 'alerts' && <AlertsView alerts={alerts} />}
            {panel === 'chart' && <ChartView vehicles={vehicles} />}
            {panel === 'commute' && <MyCommuteView />}
          </Paper>
        </Fade>

        {/* Refresh controls in the bottom-left corner.
            In onChange, `e` is the event: e.target is the switch, e.target.checked is on/off. */}
        <Paper className="controls">
          <Button variant="contained" size="small" onClick={loadData} disabled={loading}>
            {loading ? 'Loading...' : 'Refresh'}
          </Button>
          <FormControlLabel
            control={<Switch checked={autoRefresh} onChange={(e) => setAutoRefresh(e.target.checked)} />}
            label="Auto-refresh"
          />
          <span>Updated {lastUpdated}</span>
        </Paper>

        {/* A short description of the project in the top-right corner.
            target="_blank" opens the link in a new tab. */}
        <Paper className="about">
          <Typography variant="body2">
            <strong>Where's Charlie?</strong> shows every MBTA train in Boston live. See where they are, check
            service alerts, and save your stops to see when the next train is coming.
          </Typography>
          <Typography variant="body2" sx={{ mt: 1 }}>
            Check out my other projects:{' '}
            <a href="https://github.com/darkest-teddy" target="_blank" rel="noreferrer">
              github.com/darkest-teddy
            </a>
          </Typography>
        </Paper>

        {error && (
          <Alert severity="error" className="error">
            {error}
          </Alert>
        )}
      </div>
    </div>
  )
}

export default App
