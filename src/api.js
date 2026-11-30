// All the code that talks to the MBTA API lives in this file.
// Docs (every endpoint and field): https://api-v3.mbta.com/docs/swagger/index.html
//
// WHAT THE MBTA SENDS BACK
// Every reply has a list called `data`. Each item in it looks like this:
//   {
//     id: 'G-10028',
//     attributes: { latitude: 42.35, longitude: -71.06, ... },  <- the item's details
//     relationships: { route: { data: { id: 'Green-E' } } }     <- links to other items
//   }
// So to read a detail, use: item.attributes.nameOfTheDetail
//
// EVERY FUNCTION BELOW WORKS THE SAME WAY
//   1. Ask the MBTA for data:       const json = await getJson('/endpoint?filters')
//   2. Go through each item:        for (const item of json.data) { ... }
//   3. Keep only what we need:      results.push({ name: item.attributes.name })
//   4. Give back the simple list:   return results
//
// TO ADD A NEW API CALL, copy this and change the endpoint and the fields:
//   export async function fetchStops() {
//     const json = await getJson('/stops?filter[route_type]=1')
//     const stops = []
//     for (const stop of json.data) {
//       stops.push({ id: stop.id, name: stop.attributes.name })
//     }
//     return stops
//   }
//
// route_type numbers used by the MBTA:
//   0 = light rail (Green Line, Mattapan)
//   1 = subway (Red, Orange, Blue)
//   2 = commuter rail

import polyline from '@mapbox/polyline' // a small library that decodes the track shapes

const BASE_URL = 'https://api-v3.mbta.com'

// Optional free API key from the .env file.
// Without a key the MBTA allows 20 requests per minute. With one, 1000.
const API_KEY = import.meta.env.VITE_MBTA_API_KEY

// Every MBTA request goes through here. It adds the API key (if there is one),
// sends the request, checks that it worked, and returns the data.
async function getJson(path) {
  let url = BASE_URL + path
  if (API_KEY) {
    url = url + '&api_key=' + API_KEY // every path below already has a "?", so we add with "&"
  }

  // fetch() sends the web request. await waits for the reply to come back.
  const response = await fetch(url)

  // 429 means "too many requests": we went over the per-minute limit
  if (response.status === 429) {
    throw new Error('Too many requests to the MBTA. Wait a minute, then refresh.')
  }
  // response.ok is true when the request worked (status 200 to 299)
  if (!response.ok) {
    throw new Error('Could not load data from the MBTA')
  }

  // .json() turns the reply's text into a JavaScript object we can read
  return await response.json()
}

// When a request has include=..., the MBTA sends the extra details
// (like route and stop info) in a second list called json.included.
// This finds one item in that list by its type ("route" or "stop") and its id.
function findIncluded(json, type, id) {
  for (const item of json.included) {
    if (item.type === type && item.id === id) {
      return item
    }
  }
  return null
}

// Groups route ids into the line names we show in the app.
// "Green-B", "Green-C", ... all become "Green".
// "CR-Worcester", "CR-Lowell", ... all become "Commuter Rail".
// "Red", "Orange", "Blue", "Mattapan" stay as they are.
function getLineName(routeId) {
  if (routeId.startsWith('Green')) {
    return 'Green'
  }
  if (routeId.startsWith('CR-')) {
    return 'Commuter Rail'
  }
  return routeId
}

// Turns the MBTA's status codes into plain words for the popup.
function getStatusText(statusCode) {
  if (statusCode === 'IN_TRANSIT_TO') {
    return 'Moving'
  }
  if (statusCode === 'INCOMING_AT') {
    return 'Arriving'
  }
  return 'Stopped at station' // the only other code is STOPPED_AT
}

// Gets every train running right now.
export async function fetchVehicles() {
  // include=stop,route also sends back each train's stop and route details
  const json = await getJson('/vehicles?filter[route_type]=0,1,2&include=stop,route')

  const vehicles = []
  for (const vehicle of json.data) {
    const routeId = vehicle.relationships.route.data.id
    const route = findIncluded(json, 'route', routeId)

    // Some trains aren't heading to a stop right now, so the stop link can be null
    let stopName = 'Unknown'
    const stopLink = vehicle.relationships.stop.data
    if (stopLink !== null) {
      const stop = findIncluded(json, 'stop', stopLink.id)
      stopName = stop.attributes.name
    }

    // Each route has two directions, numbered 0 and 1
    const direction = vehicle.attributes.direction_id
    const directionName = route.attributes.direction_names[direction]       // e.g. "West"
    const destination = route.attributes.direction_destinations[direction] // e.g. "Heath Street"

    // The MBTA's color for each line, except Mattapan, which we show in yellow
    let color = '#' + route.attributes.color // e.g. "#00843D"
    if (routeId === 'Mattapan') {
      color = '#E5A800'
    }

    // To show something new in the popup: add it here, then add it to the <Popup> in MapView.jsx
    vehicles.push({
      id: vehicle.id,
      lat: vehicle.attributes.latitude,
      lng: vehicle.attributes.longitude,
      routeName: route.attributes.long_name,           // e.g. "Green Line E"
      line: getLineName(routeId),                      // e.g. "Green"
      color: color,
      direction: directionName + ' to ' + destination, // e.g. "West to Heath Street"
      status: getStatusText(vehicle.attributes.current_status), // e.g. "Arriving"
      stopName: stopName, // the next stop, or the station it's stopped at
    })
  }
  return vehicles
}

// Gets every active service alert for subway and commuter rail.
export async function fetchAlerts() {
  const json = await getJson('/alerts?filter[route_type]=0,1,2')

  const alerts = []
  for (const alert of json.data) {
    // An alert lists everything it affects, often with the same route repeated.
    // Build a list of line names, adding each one only once.
    const lines = []
    for (const entity of alert.attributes.informed_entity) {
      if (entity.route) {
        const line = getLineName(entity.route)
        if (!lines.includes(line)) {
          lines.push(line)
        }
      }
    }

    // To show something new on an alert: add it here, then show it in AlertsView.jsx
    alerts.push({
      id: alert.id,
      severity: alert.attributes.severity, // a number from 0 to 10, higher is worse
      effect: alert.attributes.effect.replaceAll('_', ' ').toLowerCase(), // "STATION_ISSUE" -> "station issue"
      header: alert.attributes.header, // the alert's message
      lines: lines.join(', '),         // turns the list into one string: "Red, Orange"
    })
  }
  return alerts
}

// The lines we draw on the map, and their colors.
// `routes` goes in the URL. The Green Line is four routes (B, C, D, E),
// and the Commuter Rail is thirteen.
const MAP_LINES = [
  { line: 'Red', routes: 'Red', color: '#DA291C' },
  { line: 'Mattapan', routes: 'Mattapan', color: '#E5A800' },
  { line: 'Orange', routes: 'Orange', color: '#ED8B00' },
  { line: 'Blue', routes: 'Blue', color: '#003DA5' },
  { line: 'Green', routes: 'Green-B,Green-C,Green-D,Green-E', color: '#00843D' },
  {
    line: 'Commuter Rail',
    routes:
      'CR-Fairmount,CR-NewBedford,CR-Fitchburg,CR-Worcester,CR-Franklin,CR-Greenbush,CR-Haverhill,' +
      'CR-Kingston,CR-Lowell,CR-Needham,CR-Newburyport,CR-Providence,CR-Foxboro',
    color: '#80276C',
  },
]

// Gets the track shapes for each line from /shapes, so the map can draw them.
export async function fetchRouteLines() {
  const routeLines = []

  // One request per line. A line has several shapes (branches, directions, short trips).
  for (const mapLine of MAP_LINES) {
    const json = await getJson('/shapes?filter[route]=' + mapLine.routes)

    for (const shape of json.data) {
      routeLines.push({
        id: shape.id,
        line: mapLine.line,
        color: mapLine.color,
        // The shape's path comes squeezed into one short string (an "encoded polyline").
        // polyline.decode() turns it into a list of points: [[lat, lng], [lat, lng], ...]
        points: polyline.decode(shape.attributes.polyline),
      })
    }
  }
  return routeLines
}

// Gets the next 5 trains arriving at one station, soonest first.
// stopId is an MBTA station id like "place-kencl" (Kenmore).
export async function fetchArrivals(stopId) {
  // route_type=0,1,2 means trains only, since many stations also have bus stops
  const json = await getJson('/predictions?filter[stop]=' + stopId + '&filter[route_type]=0,1,2&include=route')

  const arrivals = []
  for (const prediction of json.data) {
    // A train starting its trip here has no arrival time, only a departure time
    let time = prediction.attributes.arrival_time
    if (time === null) {
      time = prediction.attributes.departure_time
    }
    if (time === null) {
      continue // cancelled trips have no time at all, so skip them
    }

    // new Date(time) reads the time; new Date() is right now.
    // Subtracting two dates gives milliseconds. 60000 milliseconds = 1 minute.
    const minutes = Math.round((new Date(time) - new Date()) / 60000)
    if (minutes < 0) {
      continue // this train already left
    }

    const route = findIncluded(json, 'route', prediction.relationships.route.data.id)
    const direction = prediction.attributes.direction_id // 0 or 1

    arrivals.push({
      id: prediction.id,
      routeName: route.attributes.long_name,                           // e.g. "Green Line D"
      destination: route.attributes.direction_destinations[direction], // e.g. "Riverside"
      minutes: minutes,
    })
  }

  // Sort soonest first. sort() compares two arrivals at a time: a negative number puts `a` first.
  arrivals.sort(function (a, b) {
    return a.minutes - b.minutes
  })

  // Keep only the first 5
  return arrivals.slice(0, 5)
}
