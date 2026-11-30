// The map. It shows each line's track in its color and a dot for every train.
// Clicking a dot opens a popup with that train's details.
import { useState } from 'react'
import { MapContainer, TileLayer, ZoomControl, Polyline, CircleMarker, Popup } from 'react-leaflet'
import { Chip } from '@mui/material'

// The line filters, and each one's color
const LINES = [
  { name: 'All', color: '#555555' },
  { name: 'Red', color: '#DA291C' },
  { name: 'Mattapan', color: '#E5A800' },
  { name: 'Orange', color: '#ED8B00' },
  { name: 'Blue', color: '#003DA5' },
  { name: 'Green', color: '#00843D' },
  { name: 'Commuter Rail', color: '#80276C' },
]

// Props are the values App.jsx passes in: <MapView vehicles={...} routeLines={...} />
// The { } in the line below pulls each one out into its own variable.
function MapView({ vehicles, routeLines }) {
  const [lineFilter, setLineFilter] = useState('All')

  // Start by showing everything. If a line is chosen, keep only that line's trains and tracks.
  // .filter() keeps the items where the check is true. `(v) => v.line === lineFilter`
  // is a short function: "for each train v, is it on the chosen line?"
  let shownVehicles = vehicles
  let shownLines = routeLines
  if (lineFilter !== 'All') {
    shownVehicles = vehicles.filter((v) => v.line === lineFilter)
    shownLines = routeLines.filter((r) => r.line === lineFilter)
  }

  // <> and </> group the filters and the map together without adding an extra tag
  return (
    <>
      {/* Line filters: one chip per line, in that line's color, floating right on the map.
          The selected chip gets a white outline. boxShadow adds a small shadow so the
          chips stand out from the map. */}
      <div className="filters">
        {LINES.map((line) => (
          <Chip
            key={line.name}
            label={line.name}
            onClick={() => setLineFilter(line.name)}
            sx={{
              bgcolor: line.color,
              color: 'white',
              boxShadow: 2,
              border: line.name === lineFilter ? '2px solid white' : '2px solid transparent',
              '&:hover': { bgcolor: line.color }, // keep the color when the mouse is over it
            }}
          />
        ))}
      </div>

      {/* center is [latitude, longitude] for downtown Boston.
          zoomControl={false} + <ZoomControl> moves the zoom buttons to the bottom-right. */}
      <MapContainer center={[42.3601, -71.0589]} zoom={12} zoomControl={false} className="map">
        {/* The map images come from OpenStreetMap */}
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <ZoomControl position="bottomright" />

        {/* One colored line per track. interactive: false lets clicks go through to the trains.
            In {{ ... }}, the outer braces mean "JavaScript goes here" and the inner ones are an object. */}
        {shownLines.map((r) => (
          <Polyline key={r.id} positions={r.points} pathOptions={{ color: r.color, weight: 4, interactive: false }} />
        ))}

        {/* One colored dot per train. pane="markerPane" draws the dots above the track lines. */}
        {shownVehicles.map((v) => (
          <CircleMarker
            key={v.id}
            pane="markerPane"
            center={[v.lat, v.lng]}
            radius={7}
            pathOptions={{ color: 'white', weight: 1, fillColor: v.color, fillOpacity: 1 }}
          >
            <Popup>
              <strong>Route:</strong> {v.routeName}
              <br />
              <strong>Direction:</strong> {v.direction}
              <br />
              <strong>Status:</strong> {v.status}
              <br />
              <strong>Stop:</strong> {v.stopName}
            </Popup>
          </CircleMarker>
        ))}
      </MapContainer>
    </>
  )
}

export default MapView
