import './App.css'
import { useCallback, useEffect, useState } from 'react'
import { MapContainer, TileLayer, CircleMarker, Popup } from 'react-leaflet'
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Rectangle,
} from 'recharts'

const views = [
  {
    id: 'routes',
    label: 'Routes',
    filterLabel: 'Route',
    chartTitle: 'Vehicles by route',
  },
  {
    id: 'lines',
    label: 'Lines',
    filterLabel: 'Line',
    chartTitle: 'Vehicles by line',
  },
  {
    id: 'stops',
    label: 'Stops',
    filterLabel: 'Reported stop',
    chartTitle: 'Vehicles by reported stop',
  },
]

const lineChips = [
  { id: 'all', label: 'All lines', color: '#64748b' },
  { id: 'Red', label: 'Red', color: '#da291c' },
  { id: 'Orange', label: 'Orange', color: '#ed8b00' },
  { id: 'Blue', label: 'Blue', color: '#003da5' },
  { id: 'Green', label: 'Green', color: '#00843d' },
  { id: 'Mattapan', label: 'Mattapan', color: '#da291c' },
  { id: 'CommuterRail', label: 'Commuter Rail', color: '#80276c' },
]

function getLineGroup(routeId) {
  if (routeId.startsWith('Green-')) return 'Green'
  if (routeId.startsWith('CR-')) return 'CommuterRail'
  return routeId
}

function App() {
  const [vehicles, setVehicles] = useState([])
  const [included, setIncluded] = useState([])
  const [etaByVehicle, setEtaByVehicle] = useState({})
  const [selectedLine, setSelectedLine] = useState('all')
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [lastUpdated, setLastUpdated] = useState(null)
  const [refreshError, setRefreshError] = useState('')
  const [activeView, setActiveView] = useState('routes')
  const [selectedGroup, setSelectedGroup] = useState('')

  const getTransitData = useCallback(async () => {
    setIsRefreshing(true)
    setRefreshError('')

    try {
      const url =
        'https://api-v3.mbta.com/vehicles?sort=longitude&filter%5Broute_type%5D=0,1,2&include=stop,route,trip'
      const response = await fetch(url)

      if (!response.ok) {
        throw new Error(`Vehicle request failed (${response.status})`)
      }

      const result = await response.json()

      if (!Array.isArray(result.data)) {
        throw new Error('MBTA returned an unexpected response')
      }

      setVehicles(result.data)
      setIncluded(result.included ?? [])
      setLastUpdated(new Date())
    } catch (error) {
      console.error('Failed to fetch vehicles:', error)
      setRefreshError('Couldn’t refresh trains. Try again.')
    } finally {
      setIsRefreshing(false)
    }
  }, [])

  useEffect(() => {
    getTransitData()
  }, [getTransitData])

  async function loadEta(vehicleId, tripId, stopId, stopSequence) {
    if (!tripId || !stopId || !Number.isFinite(stopSequence)) return

    setEtaByVehicle(previous => ({
      ...previous,
      [vehicleId]: 'Loading…',
    }))

    let eta = 'ETA unavailable'

    try {
      const params = new URLSearchParams({ 'filter[trip]': tripId })
      const response = await fetch(`https://api-v3.mbta.com/predictions?${params}`)

      if (!response.ok) {
        throw new Error(`Prediction request failed: ${response.status}`)
      }

      const result = await response.json()
      const prediction = result.data.find(entry =>
        entry.relationships?.stop?.data?.id === stopId &&
        entry.attributes?.stop_sequence === stopSequence
      )

      const arrivalMs = Date.parse(prediction?.attributes?.arrival_time)
      const remainingMs = arrivalMs - Date.now()

      if (Number.isFinite(remainingMs) && remainingMs >= 0) {
        eta = remainingMs < 60_000
          ? '<1 min'
          : `${Math.ceil(remainingMs / 60_000)} min`
      }
    } catch (error) {
      console.error('Failed to fetch ETA:', error)
    }

    setEtaByVehicle(previous => ({
      ...previous,
      [vehicleId]: eta,
    }))
  }

  const view = views.find(item => item.id === activeView)

  const routesById = new Map(
    included.filter(record => record.type === 'route').map(route => [route.id, route])
  )

  const stopsById = new Map(
    included.filter(record => record.type === 'stop').map(stop => [stop.id, stop])
  )

  const counts = new Map()

  const groupedVehicles = vehicles.map(vehicle => {
    const routeId = vehicle.relationships?.route?.data?.id ?? ''
    const stopId = vehicle.relationships?.stop?.data?.id
    const routeName = routesById.get(routeId)?.attributes?.long_name ||
      routeId || 'Unknown route'
    const stopName = stopsById.get(stopId)?.attributes?.name || 'Unknown stop'

    let groupId = routeId || 'unknown-route'
    let label = routeName

    if (activeView === 'lines') { 
      groupId = getLineGroup(routeId) || 'unknown-line'
      if (groupId === 'Green') label = 'Green Line'
      if (groupId === 'CommuterRail') label = 'Commuter Rail'
    }

    if (activeView === 'stops') {
      label = stopName
      groupId = stopName
    }

    counts.set(groupId, {
      id: groupId,
      label,
      count: (counts.get(groupId)?.count ?? 0) + 1,
      color: activeView === 'stops'
        ? '#4169d8'
        : `#${routesById.get(routeId)?.attributes?.color || '64748b'}`,
    })
    return { vehicle, groupId }
  })

  const chartData = [...counts.values()].sort((a, b) => b.count - a.count)
  const options = [...chartData].sort((a, b) => a.label.localeCompare(b.label))

  const filteredVehicles = groupedVehicles
    .filter(({ vehicle, groupId }) => {
      const routeId = vehicle.relationships?.route?.data?.id ?? ''
      const matchesLine =
        selectedLine === 'all' || getLineGroup(routeId) === selectedLine
      const matchesGroup = selectedGroup === '' || groupId === selectedGroup

      return matchesLine && matchesGroup
    })
    .map(({ vehicle }) => vehicle)

  return (
    <div className="dashboard">
      <aside className="dashboard-sidebar">
        <div className="dashboard-brand">Boston Transit</div>

        <p role="status">
          {isRefreshing
            ? 'Updating train data…'
            : lastUpdated
              ? `Last updated ${lastUpdated.toLocaleTimeString()}`
              : 'Waiting for train data'}
        </p>

        <nav className="dashboard-nav" aria-label="Dashboard views">
          {views.map(item => (
            <button
              key={item.id}
              type="button"
              aria-pressed={activeView === item.id}
              onClick={() => {
                if (activeView === item.id) return
                setActiveView(item.id)
                setSelectedGroup('')
              }}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </aside>

      <main className="dashboard-main">
        <header className="dashboard-header">
          <div>
            <h1>Finding Some Calm in the Chaos</h1>
            <p>{view.label} · {filteredVehicles.length} vehicles in this selection</p>
          </div>

          <button
            className="refresh-button"
            type="button"
            aria-label="Refresh train data"
            title="Refresh train data"
            onClick={getTransitData}
            disabled={isRefreshing}
          >
            <span aria-hidden="true">↻</span>
          </button>
        </header>

        {refreshError && <p className="refresh-error" role="alert">{refreshError}</p>}

        <section className="map-panel" aria-label="Live train map">
          <div className="map-toolbar">
            <label htmlFor="vehicle-filter">{view.filterLabel}</label>
            <select
              id="vehicle-filter"
              value={selectedGroup}
              onChange={event => setSelectedGroup(event.target.value)}
            >
              <option value="">All {view.label.toLowerCase()}</option>

              {selectedGroup && !counts.has(selectedGroup) && (
                <option value={selectedGroup}>Previous selection · no vehicles</option>
              )}

              {options.map(option => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div className="line-chips" role="group" aria-label="Filter map by line">
            {lineChips.map(line => (
              <button
                key={line.id}
                type="button"
                className="line-chip"
                style={{ '--line-color': line.color }}
                aria-pressed={selectedLine === line.id}
                onClick={() => {
                  setSelectedLine(line.id)
                  setSelectedGroup('')
                }}
              >
                <span className="line-dot" aria-hidden="true" />
                {line.label}
              </button>
            ))}
          </div>

          {vehicles.length > 0 && filteredVehicles.length === 0 && (
            <p className="map-empty">No vehicles in this snapshot match your filters.</p>
          )}

          <MapContainer center={[42.36008, -71.05888]} zoom={12} style={{ height: 450 }}>
            <TileLayer
              url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            />

            {filteredVehicles.map(vehicle => {
              const latitude = vehicle.attributes.latitude
              const longitude = vehicle.attributes.longitude

              if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
                return null
              }

              const stopId = vehicle.relationships?.stop?.data?.id
              const stop = included.find(
                record => record.type === 'stop' && record.id === stopId
              )
              const route = included.find(
                line => line.type === 'route' && line.id === vehicle.relationships?.route?.data?.id
              )

              const stopName = stop?.attributes?.name ?? 'Stop unavailable'
              const routeName = route?.attributes?.long_name ?? 'Route unavailable'
              const color = '#' + (route?.attributes?.color || '555555')

              const tripId = vehicle.relationships?.trip?.data?.id
              const trip = included.find(
                record => record.type === 'trip' && record.id === tripId
              )

              const status = vehicle.attributes.current_status
              const isStopped = status === 'STOPPED_AT'
              const isApproaching = status === 'IN_TRANSIT_TO' || status === 'INCOMING_AT'

              return (
                <CircleMarker
                  key={vehicle.id}
                  center={[latitude, longitude]}
                  radius={6}
                  pathOptions={{ color, fillColor: color, fillOpacity: 0.85 }}
                  eventHandlers={{
                    popupopen: () => {
                      if (isApproaching) {
                        loadEta(vehicle.id, tripId, stopId, vehicle.attributes.current_stop_sequence)
                      }
                    },
                  }}
                >
                  <Popup className="train-popup">
                    <div className="train-details" style={{ '--line-color': color }}>
                      <span className="train-badge">
                        <span className="line-dot" aria-hidden="true" />
                        {routeName}
                      </span>

                      <p className="train-destination">
                        {trip?.attributes?.headsign
                          ? `Towards ${trip.attributes.headsign}`
                          : 'Destination unavailable'}
                      </p>

                      <div className="train-arrival">
                        <div>
                          <span className="train-stop-label">
                            {isStopped ? 'Current stop' : isApproaching ? 'Next stop' : 'Reported stop'}
                          </span>
                          <strong>{stopName}</strong>
                        </div>

                        {isStopped && <strong className="train-eta">At station</strong>}
                        {isApproaching && (
                          <strong className="train-eta">
                            {etaByVehicle[vehicle.id] ?? 'ETA unavailable'}
                          </strong>
                        )}
                      </div>
                    </div>
                  </Popup>
                </CircleMarker>
              )
            })}
          </MapContainer>
        </section>

        <section className="chart-panel" aria-labelledby="chart-heading">
          <h2 id="chart-heading">{view.chartTitle}</h2>

          {chartData.length > 0 ? (
            <div key={activeView} className="chart-enter">
              <ResponsiveContainer width="100%" height={Math.max(240, chartData.length * 30)}>
                <BarChart
                  data={chartData}
                  layout="vertical"
                  margin={{ top: 8, right: 24, bottom: 8, left: 8 }}
                >
                  <XAxis type="number" allowDecimals={false} />
                  <YAxis type="category" dataKey="label" width={120} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar
                    dataKey="count"
                    name="Vehicles"
                    isAnimationActive={false}
                    shape={props => (
                      <Rectangle
                        {...props}
                        fill={props.payload?.color ?? '#4169d8'}
                        radius={[0, 5, 5, 0]}
                      />
                    )}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p>No vehicle data to chart.</p>
          )}
        </section>
      </main>
    </div>
  )
}

export default App