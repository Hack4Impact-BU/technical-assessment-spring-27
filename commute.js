
;(() => {
  const storageKey = 'boston-chaos-meter:commute-stops'
  const saved = new Map()
  const originalTabs = [...document.querySelectorAll('nav [data-view]')]
  let stationCatalog = null

  const tab = element('button', 'My Commute')
  tab.type = 'button'
  tab.setAttribute('aria-pressed', 'false')
  originalTabs[0].parentElement.append(tab)

  const panel = element('section')
  panel.className = 'content commute-panel'
  panel.hidden = true
  panel.setAttribute('aria-label', 'My Commute')
  document.getElementById('analytics-view').after(panel)

  const searchLabel = element('label', 'Find a station')
  searchLabel.htmlFor = 'commute-search'
  const search = element('input')
  search.type = 'search'
  search.id = 'commute-search'
  search.placeholder = 'e.g. Boston University'
  search.autocomplete = 'off'

  const searchStatus = element('p')
  searchStatus.setAttribute('role', 'status')
  const searchResults = element('ul')
  searchResults.className = 'commute-search-results'
  const storageStatus = element('p')
  storageStatus.setAttribute('role', 'status')
  const empty = element('p', 'No saved stops yet.')
  const cards = element('div')
  cards.className = 'commute-cards'

  panel.append(
    element('h2', 'My Commute'),
    searchLabel, element('br'), search, searchStatus, searchResults,
    element('h3', 'Saved stops'), storageStatus, empty, cards
  )

  // Store station IDs and names only. Predictions come from MBTA each time.
  function persist() {
    try {
      const stops = [...saved.values()].map(({ id, name }) => ({ id, name }))
      localStorage.setItem(storageKey, JSON.stringify(stops))
      storageStatus.textContent = ''
    } catch {
      storageStatus.textContent = 'Browser storage is unavailable. Changes apply until you reload.'
    }
  }

  function addStop({ id, name }) {
    if (saved.has(id)) return
    const card = element('article')
    const remove = element('button', 'Remove stop')
    remove.type = 'button'
    remove.setAttribute('aria-label', `Remove ${name}`)
    const arrivals = element('ul')
    card.className = 'commute-card'
    arrivals.className = 'commute-arrivals'
    const status = element('p')

    card.append(element('h4', name), remove, status, arrivals)
    cards.append(card)

    const stop = {
        id, name, card, status, arrivals,
        predictions: null, loading: false, error: false
    }
    saved.set(id, stop)
    empty.hidden = true

    remove.addEventListener('click', () => {
      saved.delete(id)
      card.remove()
      empty.hidden = saved.size > 0
      persist()
      renderSearch()
      search.focus()
    })
  }

  try {
    const bookmarks = JSON.parse(localStorage.getItem(storageKey) ?? '[]')
    if (Array.isArray(bookmarks)) {
      for (const stop of bookmarks) {
        if (typeof stop?.id === 'string' && typeof stop?.name === 'string') {
          addStop(stop)
        }
      }
    }
  } catch {
    storageStatus.textContent = 'Saved stops could not be loaded from browser storage.'
  }

  function renderSearch() {
    searchResults.replaceChildren()
    if (!stationCatalog) return

    const query = search.value.trim().toLowerCase()
    if (!query) {
      searchStatus.textContent = 'Type a station name to search.'
      return
    }

    const matches = stationCatalog
      .filter(stop => stop.name.toLowerCase().includes(query))
      .slice(0, 8)

    searchStatus.textContent = matches.length ? '' : 'No matching stations.'
    for (const stop of matches) {
      const row = element('li')
      const isSaved = saved.has(stop.id)
      const button = element('button', `${isSaved ? 'Saved' : 'Save'} · ${stop.name}`)
      button.type = 'button'
      button.disabled = isSaved
      button.addEventListener('click', () => {
        addStop(stop)
        persist()
        renderSearch()
        search.focus()
        void refreshStop(saved.get(stop.id))
      })
      row.append(button)
      searchResults.append(row)
    }
  }

  search.addEventListener('input', renderSearch)

  async function loadStations() {
    if (stationCatalog) {
      renderSearch()
      return
    }

    searchStatus.textContent = 'Loading MBTA stations…'
    try {
      // Parent stations combine predictions from both directions at one stop.
      const feed = await fetchFeed('stops', {
        'filter[location_type]': '1',
        'fields[stop]': 'name'
      })
      stationCatalog = feed.data
        .map(({ id, attributes }) => ({ id, name: attributes.name }))
        .sort((a, b) => a.name.localeCompare(b.name))
      renderSearch()
    } catch {
      searchStatus.textContent = 'Could not load stations. Use Refresh data to retry.'
    }
  }

  function renderArrivals(stop, now = Date.now()) {
    const upcoming = (stop.predictions ?? [])
      .filter(prediction => prediction.time >= now)
      .slice(0, 3)

    if (stop.error) {
      stop.status.textContent = upcoming.length
        ? 'Could not refresh. Showing the last estimates.'
        : 'Arrival estimates are unavailable.'
    } else if (stop.loading && stop.predictions === null) {
      stop.status.textContent = 'Loading arrivals…'
    } else {
      stop.status.textContent = upcoming.length ? '' : 'No upcoming predictions.'
    }

    stop.arrivals.replaceChildren(...upcoming.map(({ label, time }) => {
      const seconds = Math.ceil((time - now) / 1000)
      const countdown = seconds <= 30
        ? 'Due'
        : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
      return element('li', `${label} · ${countdown}`)
    }))
  }

  async function refreshStop(stop) {
    if (stop.loading) return
    stop.loading = true
    renderArrivals(stop)

    try {
      const feed = await fetchFeed('predictions', {
        'filter[stop]': stop.id,
        include: 'route,trip'
      })
      const relatedRoutes = new Map()
      const trips = new Map()
      for (const item of feed.included ?? []) {
        if (item.type === 'route') relatedRoutes.set(item.id, item.attributes)
        if (item.type === 'trip') trips.set(item.id, item.attributes)
      }

      // Parse timestamps once. The countdown is recalculated from the current time.
      stop.predictions = feed.data.flatMap(({ attributes, relationships }) => {
        if (attributes.schedule_relationship === 'CANCELLED' ||
            attributes.schedule_relationship === 'SKIPPED') return []

        const time = Date.parse(attributes.arrival_time ?? attributes.departure_time)
        if (!Number.isFinite(time)) return []

        const routeId = relationships?.route?.data?.id
        const tripId = relationships?.trip?.data?.id
        const route = relatedRoutes.get(routeId)
        const routeName = route?.short_name || route?.long_name || routeId || 'MBTA'
        const destination = trips.get(tripId)?.headsign
          || route?.direction_destinations?.[attributes.direction_id]

        return [{
            time,
            routeId,
            label: destination ? `${routeName} toward ${destination}` : routeName
        }]
      }).sort((a, b) => a.time - b.time)

    // Set the card accent when fresh predictions arrive, outside the countdown loop.
    const now = Date.now()
    const servingRoutes = stop.predictions
      .filter(prediction => prediction.time >= now)
      .map(prediction => prediction.routeId)

    stop.card.style.setProperty('--route-stripe', routeStripe(servingRoutes))

      stop.error = false
    } catch {
      stop.error = true
    } finally {
      stop.loading = false
      renderArrivals(stop)
    }
  }

  function refreshArrivals() {
    if (!panel.hidden) {
      for (const stop of saved.values()) void refreshStop(stop)
    }
  }

  // The existing tabs keep their original handlers. This tab joins their navigation.
  tab.addEventListener('click', () => {
    for (const other of originalTabs) {
      other.setAttribute('aria-pressed', 'false')
      document.getElementById(other.dataset.view).hidden = true
    }
    tab.setAttribute('aria-pressed', 'true')
    panel.hidden = false
    void loadStations()
    refreshArrivals()
  })

  for (const other of originalTabs) {
    other.addEventListener('click', () => {
      tab.setAttribute('aria-pressed', 'false')
      panel.hidden = true
    })
  }

  refreshButton.addEventListener('click', () => {
    if (panel.hidden) return
    if (!stationCatalog) void loadStations()
    refreshArrivals()
  })

  // Poll the API every 30 seconds. Update the display locally every second.
  setInterval(refreshArrivals, 30000)
  setInterval(() => {
    if (panel.hidden || document.hidden) return
    const now = Date.now()
    for (const stop of saved.values()) renderArrivals(stop, now)
  }, 1000)
})()