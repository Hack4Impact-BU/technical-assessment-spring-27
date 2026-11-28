import './App.css';
import { useState, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, CircleMarker } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { TrainFront, MapPin, CirclePause, Activity, RefreshCw } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';

function App() {
  
  const [vehiclecount, setvehiclecount] = useState(0)

  const [vehicles, setvechiles] = useState([])

  const [selectedroute, setselectedroute] = useState('All')

  const [lastUpdated, setlastUpdated] = useState(null)

  const [stops, setstops] = useState([])

  const [routes, setRoutes] = useState([])

  const [activeTab, setActiveTab] = useState('map')

  const filteredvehicles = vehicles.filter(
    vehicle => selectedroute === 'All' ||
    vehicle?.relationships?.route?.data?.id === selectedroute
  )
  const stoppedVehicles = filteredvehicles.filter(
    vehicle => vehicle.attributes.current_status === 'STOPPED_AT'
  )

  const movingvehicles = filteredvehicles.filter(
    vehicle => vehicle.attributes.current_status === 'IN_TRANSIT_TO' ||
    vehicle.attributes.current_status === 'INCOMING_AT'
  )

  const redvehicles = vehicles.filter(
    vehicle => vehicle?.relationships?.route?.data?.id === 'Red'
  )

  const bluevehicles = vehicles.filter(
    vehicle => vehicle?.relationships?.route?.data?.id === 'Blue'
  )

  const orangevehicles = vehicles.filter(
    vehicle => vehicle?.relationships?.route?.data?.id === 'Orange'
  )
  
  const greenvehicles = vehicles.filter(
    vehicle => vehicle?.relationships?.route?.data?.id === 'Green-B' ||
    vehicle?.relationships?.route?.data?.id === 'Green-C' ||
    vehicle?.relationships?.route?.data?.id === 'Green-D' ||
    vehicle?.relationships?.route?.data?.id === 'Green-E'
  )

  const chartdata = [
    { line: 'Red', count: redvehicles.length},
    { line: 'Orange', count: orangevehicles.length},
    { line: 'Green', count: greenvehicles.length},
    { line: 'Blue', count: bluevehicles.length}
  ]

  
  const routeColors = {
    Red: '#DA291C',
    Orange: '#ED8B00',
    Blue: '#003DA5',
    'Green-B': '#00843D',
    'Green-C': '#00843D',
    'Green-D': '#00843D',
    'Green-E': '#00843D',
    'Green': '#00843D'
};
  
  async function getRoutes() {
    const response = await fetch('https://api-v3.mbta.com/routes')
    const data = await response.json()
    
    setRoutes(data.data)
}
  async function getTrains() {
      console.log("getTrains was called!")
      const ur1 = 'https://api-v3.mbta.com/vehicles?include=stop'
      const response = await fetch(ur1)

      if (!response.ok) {
        throw new Error('MBTA request failed')
      }
      const mbtatrains = await response.json()
      
      setvehiclecount(mbtatrains.data.length)

      setvechiles(mbtatrains.data)

      setlastUpdated(new Date())

      setstops(mbtatrains.included)
    }
  useEffect(() => {
    
    getTrains()
    getRoutes()

    const intervalid = setInterval(getTrains, 30000)
    return () => clearInterval(intervalid);

  }, []);
  
  
return (
  <div>
    
    <div className="dashboard-header">
      <h1>The T-Pulse</h1>
      <p className="dashboard-description">
      Your real-time window into Boston's transit network.
      Track live MBTA vehicles, explore subway routes,
      and uncover how the T is moving across the city.
      </p>
    </div>
    
    <div className='tab-buttons'>
      <button 
      className={activeTab === 'map' ? 'tab-active': 'tab-inactive'}
      onClick={() => setActiveTab('map')}>
        Live Map
      </button>
      <button 
      className={activeTab === 'analytics' ? 'tab-active': 'tab-inactive'}
      onClick={() => setActiveTab('analytics')}>
        Subway Analytics
      </button>
    </div>

    {activeTab === "map" && (
    <div className='map-view'>
      <div className="stats-container">

      <div className="route-card">
        <MapPin size={30} color="#38BDF8" />
        <p>Currently Viewing:</p>
        <h2
          className="route-name"
          style={{ color: routeColors[selectedroute] || '#64748B' }}
        >
          {selectedroute}
        </h2>
      </div>

      <div className="stat-card">
        <TrainFront size={30} color="#38BDF8" />
        <p>Total Vehicles Tracked</p>
        <h2>{filteredvehicles.length}</h2>
      </div>

      <div className="stopped-card">
        <CirclePause size={30} color="#38BDF8" />
        <p>Vehicles Stopped</p>
        <h2>{stoppedVehicles.length}</h2>
      </div>

      <div className="moving-card">
        <Activity size={30} color="#38BDF8" />
        <p>In Transit + Approaching</p>
        <h2>{movingvehicles.length}</h2>
      </div>

    </div>

    <p>
      Last Updated: {lastUpdated ? lastUpdated.toLocaleTimeString() : 'Loading...'}
    </p>
    
    <button className='refresh-button' onClick={() => getTrains()}>
      <RefreshCw size={18} color="#38BDF8" />
      Refresh Data
    </button>

    <button className='all-routes-button' onClick={() => setselectedroute('All')}>
      All Routes
    </button>
    <button className='red-button' onClick={() => setselectedroute('Red')}>
      Red Line
    </button>
    <button className='orange-button' onClick={() => setselectedroute('Orange')}>
      Orange Line
    </button>
    <button className='blue-button' onClick={() => setselectedroute('Blue')}>
      Blue Line
    </button>
    <button className='green-button' onClick={() => setselectedroute('Green-B')}>
      Green-B Line
    </button>
    <button className='green-button' onClick={() => setselectedroute('Green-C')}>
      Green-C Line
    </button>
    <button className='green-button' onClick={() => setselectedroute('Green-D')}>
      Green-D Line
    </button>
    <button className='green-button' onClick={() => setselectedroute('Green-E')}>
      Green-E Line
    </button>

    <MapContainer
      center={[42.3601, -71.0589]}
      zoom={13}
      style={{ height: '450px', width: '100%' }}
    >
      <TileLayer
        url={'https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}@2x.png?key=' + import.meta.env.VITE_CARTO_API_KEY}
      ></TileLayer>

      {vehicles
        .filter(vehicle =>
          typeof vehicle.attributes.latitude === 'number' &&
          typeof vehicle.attributes.longitude === 'number' &&
          (selectedroute === 'All' ||
            selectedroute === vehicle.relationships?.route?.data?.id)
        )
        .map(vehicle => {
          const matchingRoute = routes.find(
            route => route.id === vehicle.relationships?.route?.data?.id
            )
          const directionName =
            matchingRoute?.attributes?.direction_names?.[vehicle.attributes.direction_id]
          return (
          <CircleMarker
            key={vehicle.id}
            radius={6}
            center={[vehicle.attributes.latitude, vehicle.attributes.longitude]}
            pathOptions={{
              color: routeColors[vehicle.relationships?.route?.data?.id] || '#64748B',
              fillColor: routeColors[vehicle.relationships?.route?.data?.id] || '#64748B',
              fillOpacity: 0.9
            }}
          >
            <Popup>
              <h3>Vehicle Information</h3>
              <p>Marker ID: {vehicle.id}</p>
              <p>Route: {vehicle?.relationships?.route?.data?.id}</p>
              <p>Direction: {directionName ?? 'Unknown'}</p>
              <p>
                Current Status: {vehicle.attributes.current_status === 'STOPPED_AT'
                  ? "Stopped at "
                  : vehicle.attributes.current_status === "INCOMING_AT"
                    ? 'Approaching '
                    : 'In transit to '
                }
                {stops.find(stop => stop.id === vehicle?.relationships?.stop?.data?.id)?.attributes?.name
                  || 'Stop unavailable'
                }
              </p>
            </Popup>
          </CircleMarker>
        )
      })}
    </MapContainer>
    </div>
    )}
  {activeTab === 'analytics' && (
  <div className='analytics-view'>
    <h2>Subway Analytics</h2>
    <ResponsiveContainer width="100%" height={350}>
      <BarChart data={chartdata}>
        <Bar dataKey='count'>
          {chartdata.map(route => (
            <Cell
              key={route.line}
              fill={routeColors[route.line]}
            >
            </Cell>
          ))}
        </Bar>
        <XAxis dataKey='line' />
        <YAxis />
        <Tooltip 
        cursor={false} 
        contentStyle={{ backgroundColor: '#202936', color: 'white'}}
        itemStyle={{ color: '#FFFFFF' }}
        />
      </BarChart>
    </ResponsiveContainer>
  </div>

  )}
  </div>
);
}
export default App;