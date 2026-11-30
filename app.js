// One color and label per dashboard line. Silver and Commuter Rail group several MBTA routes.
const lines = new Map([
  ['Red', ['Red Line', '#da291c']],
  ['Orange', ['Orange Line', '#ed8b00']],
  ['Blue', ['Blue Line', '#003da5']],
  ['Green-B', ['Green B', '#00843d']],
  ['Green-C', ['Green C', '#00843d']],
  ['Green-D', ['Green D', '#00843d']],
  ['Green-E', ['Green E', '#00843d']],
  ['Mattapan', ['Mattapan', '#da291c']],
  ['Silver', ['Silver Line', '#687983']],
  ['Commuter Rail', ['Commuter Rail', '#80276c']]
])

const silverIds = ['741', '742', '743', '746', '749', '751']
const commuterIds = [
  'CR-Fairmount', 'CR-NewBedford', 'CR-Fitchburg', 'CR-Worcester',
  'CR-Franklin', 'CR-Greenbush', 'CR-Haverhill', 'CR-Kingston',
  'CR-Lowell', 'CR-Needham', 'CR-Newburyport', 'CR-Providence', 'CR-Foxboro'
]
const routeGroups = new Map([
  ['Silver', silverIds],
  ['Commuter Rail', commuterIds]
])

const statusLabels = {
  STOPPED_AT: 'Stopped at',
  INCOMING_AT: 'Approaching',
  IN_TRANSIT_TO: 'Traveling toward'
}

const get = id => document.getElementById(id)
const lineSelect = get('line')
const refreshButton = get('refresh')
const scope = { 'filter[route_type]': '0,1,2,3' }

const markerById = new Map()
const overlayByLine = new Map()

// Keep the most recent successful data if a later refresh fails.
let vehicles = null
let alerts = null
let routes = new Map()
let updatedAt = null
let vehicleError = false
let alertError = false
let refreshing = false

const map = L.map('map', { scrollWheelZoom: false }).setView([42.351, -71.086], 12)

L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'
}).addTo(map)

// Draw paths above the map tiles and below Leaflet's default vehicle marker pane.
const shapePane = map.createPane('route-shapes')
shapePane.style.zIndex = '350'
shapePane.style.pointerEvents = 'none'

function group(routeId) {
  if (routeId?.startsWith('CR-')) return 'Commuter Rail'
  if (silverIds.includes(routeId)) return 'Silver'
  return routeId
}

// Build one stripe using the dashboard colors for the affected routes.
function routeStripe(routeIds) {
  const colors = [...new Set(
    routeIds.map(id => lines.get(group(id))?.[1]).filter(Boolean)
  )]

  if (colors.length === 0) return '#a8b2b9'
  if (colors.length === 1) return colors[0]

  const bands = colors.map((color, index) =>
    `${color} ${index / colors.length * 100}% ${(index + 1) / colors.length * 100}%`
  )

  return `linear-gradient(to bottom, ${bands.join(', ')})`
}

function lineType(id) {
  if (id === 'Commuter Rail') return 2
  if (id === 'Silver') return 3
  if (id.startsWith('Green-') || id === 'Mattapan') return 0
  return 1
}

// Use textContent when placing API text into the page or a map popup.
function element(tag, text) {
  const node = document.createElement(tag)
  if (text !== undefined) node.textContent = text
  return node
}

async function fetchFeed(endpoint, params) {
  const url = new URL(`https://api-v3.mbta.com/${endpoint}`)
  url.search = new URLSearchParams(params)
  const response = await fetch(url, { signal: AbortSignal.timeout(12000) })
  if (!response.ok) throw new Error(`MBTA returned HTTP ${response.status}`)
  return response.json()
}

// MBTA encodes each path as coordinate differences. Sum them to get Leaflet's [lat, lng] pairs.
function decodePolyline(encoded) {
  let index = 0
  let lat = 0
  let lng = 0
  const points = []

  function readDelta() {
    let value = 0
    let shift = 0
    while (index < encoded.length && shift < 30) {
      const chunk = encoded.charCodeAt(index++) - 63
      if (chunk < 0 || chunk > 63) break
      value |= (chunk & 31) << shift
      if (chunk < 32) return value & 1 ? ~(value >> 1) : value >> 1
      shift += 5
    }
    throw new Error('Invalid MBTA route geometry')
  }

  while (index < encoded.length) {
    lat += readDelta()
    lng += readDelta()
    points.push([lat / 1e5, lng / 1e5])
  }
  return points
}

function updateOverlayStatus() {
  const messages = []
  for (const [id, state] of overlayByLine) {
    if (!state.checkbox.checked) continue
    const [label] = lines.get(id)
    if (state.loading) messages.push(`Loading ${label}…`)
    if (state.error) messages.push(`${label} overlay unavailable. Use Refresh data to retry.`)
    if (state.layer && !state.layer.getLayers().length) messages.push(`No shapes returned for ${label}.`)
  }
  const status = get('overlay-status')
  status.textContent = messages.join(' ')
  status.hidden = messages.length === 0
}

// Fetch a line's shapes on demand and reuse its layer when the checkbox is toggled.
async function updateOverlay(id) {
  const state = overlayByLine.get(id)

  if (!state.checkbox.checked) {
    state.layer?.remove()
  } else if (state.layer) {
    state.layer.addTo(map)
  } else if (!state.loading) {
    state.loading = true
    state.error = false
    updateOverlayStatus()

    try {
      const routeIds = routeGroups.get(id) ?? [id]
      const feed = await fetchFeed('shapes', { 'filter[route]': routeIds.join(',') })
      const paths = []
      for (const { attributes } of feed.data) {
        if (!attributes.polyline) continue
        const points = decodePolyline(attributes.polyline)
        if (points.length < 2) continue
        paths.push(L.polyline(points, {
          pane: 'route-shapes',
          color: lines.get(id)[1],
          weight: 4,
          opacity: .72,
          interactive: false
        }))
      }

      state.layer = L.layerGroup(paths)
      // Check again in case the rider switched the overlay off while it was loading.
      if (state.checkbox.checked) state.layer.addTo(map)
    } catch (error) {
      state.error = true
      console.warn(`Could not load ${id} shapes`, error)
    } finally {
      state.loading = false
    }
  }

  updateOverlayStatus()
}

for (const [id, [label, color]] of lines) {
  lineSelect.add(new Option(label, id))

  const checkbox = element('input')
  checkbox.type = 'checkbox'
  checkbox.checked = id === 'Green-B'

  const swatch = element('span')
  swatch.className = 'overlay-swatch'
  swatch.style.backgroundColor = color
  swatch.setAttribute('aria-hidden', 'true')

  const option = element('label')
  option.className = 'overlay-option'
  option.append(checkbox, swatch, element('span', label))
  get('overlay-options').append(option)

  overlayByLine.set(id, { checkbox, layer: null, loading: false, error: false })
  checkbox.addEventListener('change', () => void updateOverlay(id))
}

// Join the vehicle feed to the route and stop details returned in "included".
function readVehicles(feed) {
  const stops = new Map()
  const includedRoutes = new Map()

  for (const item of feed.included ?? []) {
    if (item.type === 'stop') stops.set(item.id, item.attributes.name)
    if (item.type === 'route') includedRoutes.set(item.id, item.attributes)
  }

  const result = []
  for (const item of feed.data) {
    const routeId = item.relationships?.route?.data?.id
    const stopId = item.relationships?.stop?.data?.id
    const line = group(routeId)
    const fields = item.attributes
    if (!lines.has(line)) continue
    if (!Number.isFinite(fields.latitude) || !Number.isFinite(fields.longitude)) continue

    const route = includedRoutes.get(routeId)
    result.push({
      id: item.id,
      line,
      route: route?.long_name || route?.short_name || lines.get(line)[0],
      direction: route?.direction_names?.[fields.direction_id] || 'Direction unavailable',
      label: fields.label || item.id,
      position: [fields.latitude, fields.longitude],
      status: statusLabels[fields.current_status] || 'Reported stop',
      stop: stops.get(stopId)
    })
  }

  return { vehicles: result, routes: includedRoutes }
}

// Settle the requests independently so one failed feed doesn't hide the other.
async function refresh() {
  if (refreshing) return
  refreshing = true
  refreshButton.disabled = true
  refreshButton.textContent = 'Refreshing…'

  try {
    const [vehicleResult, alertResult] = await Promise.allSettled([
      fetchFeed('vehicles', { ...scope, include: 'route,stop' }).then(readVehicles),
      fetchFeed('alerts', {
        ...scope,
        'filter[datetime]': 'NOW',
        'filter[activity]': 'BOARD,RIDE,EXIT'
      }).then(feed => feed.data.map(item => item.attributes)
        .sort((a, b) => b.severity - a.severity))
    ])

    vehicleError = vehicleResult.status === 'rejected'
    alertError = alertResult.status === 'rejected'

    if (vehicleResult.status === 'fulfilled') {
      vehicles = vehicleResult.value.vehicles
      routes = vehicleResult.value.routes
      updatedAt = new Date()
    }
    if (alertResult.status === 'fulfilled') alerts = alertResult.value

    render()
  } finally {
    refreshing = false
    refreshButton.disabled = false
    refreshButton.textContent = 'Refresh data'
  }
}

function alertApplies(alert, selection) {
  return alert.informed_entity.some(entity => {
    if (entity.route) {
      const line = group(entity.route)
      return selection === 'all' ? lines.has(line) : line === selection
    }
    if (entity.route_type == null) return true
    return selection === 'all'
      ? [0, 1, 2, 3].includes(entity.route_type)
      : entity.route_type === lineType(selection)
  })
}

// Reuse markers so a feed update can move a vehicle while its popup is open.
function renderMap(visible) {
  const currentIds = new Set(visible.map(vehicle => vehicle.id))
  for (const [id, marker] of markerById) {
    if (currentIds.has(id)) continue
    marker.remove()
    markerById.delete(id)
  }

  for (const vehicle of visible) {
    let marker = markerById.get(vehicle.id)
    if (!marker) {
      const dot = element('div')
      dot.className = 'dot-fill'
      dot.style.backgroundColor = lines.get(vehicle.line)[1]
      const icon = L.divIcon({ className: 'vehicle-dot', html: dot, iconSize: [18, 18] })
      marker = L.marker(vehicle.position, {
        icon, title: vehicle.route, alt: vehicle.route
      }).addTo(map)
      markerById.set(vehicle.id, marker)
    } else {
      marker.setLatLng(vehicle.position)
    }

    const popup = element('div')
    popup.append(
      element('strong', vehicle.route),
      element('div', `${vehicle.direction} · Vehicle ${vehicle.label}`),
      element('div', vehicle.stop ? `${vehicle.status} ${vehicle.stop}` : 'Stop unavailable')
    )
    if (marker.getPopup()) marker.setPopupContent(popup)
    else marker.bindPopup(popup)
  }

  get('empty-map').hidden = vehicles === null || visible.length > 0
}

function renderAlerts(visible) {
  const empty = get('empty-alerts')
  empty.hidden = visible.length > 0
  get('alerts-table').hidden = visible.length === 0

  if (alerts === null) {
    empty.textContent = alertError ? 'Alerts unavailable.' : 'Loading alerts…'
  } else {
    empty.textContent = alertError
      ? 'No alerts in the last update for this selection.'
      : 'No active alerts for this selection.'
  }

  const rows = visible.map(alert => {
    const names = new Set()
    for (const { route } of alert.informed_entity) {
      const line = group(route)
      if (lines.has(line)) names.add(routes.get(route)?.short_name || lines.get(line)[0])
    }
    const row = element('tr')
    row.className = 'alert-row'
    row.style.setProperty(
        '--route-stripe',
        routeStripe(alert.informed_entity.map(({ route }) => route))
    )
    row.append(
      element('td', alert.header),
      element('td', [...names].join(', ') || 'Multiple routes'),
      element('td', `${alert.severity} / 10`)
    )
    return row
  })
  get('alert-rows').replaceChildren(...rows)
}

// The chart uses the same snapshot as the map, with the selected line highlighted.
function renderChart(selection) {
  const chart = get('chart')
  const empty = get('empty-chart')
  empty.hidden = vehicles !== null
  empty.textContent = vehicleError ? 'Vehicle counts unavailable.' : 'Loading vehicle counts…'
  chart.hidden = vehicles === null

  const counts = new Map()
  for (const vehicle of vehicles ?? []) {
    counts.set(vehicle.line, (counts.get(vehicle.line) ?? 0) + 1)
  }
  const max = Math.max(1, ...counts.values())

  const rows = []
  for (const [id, [label, color]] of lines) {
    const count = counts.get(id) ?? 0
    const row = element('li')
    if (selection !== 'all' && selection !== id) row.className = 'muted'

    const track = element('div')
    track.className = 'track'
    track.setAttribute('aria-hidden', 'true')
    const bar = element('div')
    bar.className = 'bar'
    bar.style.width = `${count / max * 100}%`
    bar.style.backgroundColor = color

    track.append(bar)
    row.append(element('span', label), track, element('strong', count))
    rows.push(row)
  }
  chart.replaceChildren(...rows)
}

function render() {
  const selection = lineSelect.value
  const visibleVehicles = (vehicles ?? []).filter(vehicle => selection === 'all' || vehicle.line === selection)
  const visibleAlerts = (alerts ?? []).filter(alert => alertApplies(alert, selection))

  get('summary-line').textContent = lines.get(selection)?.[0] || 'All lines'
  get('alert-count').textContent = alerts === null ? '—' : visibleAlerts.length
  get('alert-label').textContent = alertError
    ? (alerts === null ? 'Alerts unavailable' : 'Alerts from last update')
    : (alerts === null ? 'Loading alerts…' : 'Active alerts')

  const time = updatedAt?.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  get('feed-status').textContent = vehicles === null
    ? (vehicleError ? 'Vehicle feed unavailable' : 'Loading vehicles…')
    : `${visibleVehicles.length} vehicles reporting · ${time}`

  const warnings = []
  if (vehicleError) warnings.push(vehicles === null ? 'Vehicle feed unavailable.' : 'Vehicle positions may be stale.')
  if (alertError) warnings.push(alerts === null ? 'Alert feed unavailable.' : 'Alert results may be stale.')
  const notice = get('notice')
  notice.hidden = warnings.length === 0
  notice.textContent = warnings.join(' ')

  renderMap(visibleVehicles)
  renderAlerts(visibleAlerts)
  renderChart(selection)
}

// Tabs swap sections in place. Leaflet needs to remeasure when its section reappears.
const tabs = document.querySelectorAll('[data-view]')
for (const tab of tabs) {
  tab.addEventListener('click', () => {
    for (const item of tabs) {
      const active = item === tab
      item.setAttribute('aria-pressed', String(active))
      get(item.dataset.view).hidden = !active
    }
    if (tab.dataset.view === 'map-view') {
      requestAnimationFrame(() => map.invalidateSize())
    }
  })
}

lineSelect.addEventListener('change', render)
refreshButton.addEventListener('click', () => {
  void refresh()
  for (const [id, state] of overlayByLine) {
    if (state.checkbox.checked && state.error) void updateOverlay(id)
  }
})

void refresh()
void updateOverlay('Green-B')
setInterval(refresh, 30000)