import { useState } from 'react'
import { BrandHeader } from './components/BrandHeader'
import { MapPanel } from './components/MapPanel'
import { StopArrivalsPanel } from './components/StopArrivalsPanel'
import type { MapStop } from './hooks/useRouteMapData'
import { transitLines, type TransitLine } from './data/transitLines'

function App() {
  const [selectedLine, setSelectedLine] = useState<TransitLine>(transitLines[0])
  const [selectedStops, setSelectedStops] = useState<MapStop[]>([])

  function handleLineChange(line: TransitLine) {
    setSelectedLine(line)
    setSelectedStops([])
  }

  function handleStopSelect(stop: MapStop) {
    setSelectedStops((currentStops) =>
      currentStops.some((currentStop) => currentStop.id === stop.id)
        ? currentStops
        : [...currentStops, stop],
    )
  }

  function handleStopRemove(stopId: string) {
    setSelectedStops((currentStops) =>
      currentStops.filter((stop) => stop.id !== stopId),
    )
  }

  return (
    <main className="min-h-screen bg-coconut text-ink">
      <div className="mx-auto max-w-[1600px] px-4 pb-10 pt-7 sm:px-8 sm:pt-10 lg:px-12">
        <BrandHeader />

        <section className="mt-8 grid min-w-0 gap-5 xl:h-[calc(100vh-280px)] xl:min-h-[620px] xl:max-h-[820px] xl:grid-cols-[minmax(0,1.8fr)_minmax(300px,0.8fr)] xl:grid-rows-1">
          <MapPanel
            onLineChange={handleLineChange}
            onStopSelect={handleStopSelect}
            selectedLine={selectedLine}
            selectedStops={selectedStops}
          />
          <StopArrivalsPanel
            onStopRemove={handleStopRemove}
            selectedLine={selectedLine}
            selectedStops={selectedStops}
          />
        </section>

        <footer className="mx-auto mt-8 flex max-w-3xl flex-col items-center gap-2 border-t border-ink/10 pt-5 text-center text-xs text-ink/55 sm:flex-row sm:justify-between">
          <p>Made for Boston rides, big and small.</p>
          <p>Live vehicles, arrivals & service alerts</p>
        </footer>
      </div>
    </main>
  )
}

export default App
