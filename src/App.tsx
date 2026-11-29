import { useState } from 'react'
import { BrandHeader } from './components/BrandHeader'
import { MapPanel } from './components/MapPanel'
import { PageIntro } from './components/PageIntro'
import { SchedulePanel } from './components/SchedulePanel'
import { TrackerTabs, type TrackerView } from './components/TrackerTabs'
import { transitLines, type TransitLine } from './data/transitLines'

function App() {
  const [activeView, setActiveView] = useState<TrackerView>('map')
  const [selectedLine, setSelectedLine] = useState<TransitLine>(transitLines[0])
  const [selectedStop, setSelectedStop] = useState('')

  function handleLineChange(line: TransitLine) {
    setSelectedLine(line)
    setSelectedStop('')
  }

  return (
    <main className="min-h-screen bg-coconut text-ink">
      <div className="mx-auto max-w-[1440px] px-4 pb-10 pt-5 sm:px-8 sm:pt-8 lg:px-12">
        <BrandHeader />
        <PageIntro />

        <section className="mt-7">
          <TrackerTabs activeView={activeView} onChange={setActiveView} />
          <MapPanel
            isActive={activeView === 'map'}
            onLineChange={handleLineChange}
            selectedLine={selectedLine}
          />
          <SchedulePanel
            isActive={activeView === 'schedule'}
            onLineChange={handleLineChange}
            onStopChange={setSelectedStop}
            selectedLine={selectedLine}
            selectedStop={selectedStop}
          />
        </section>

        <footer className="mt-8 flex flex-col gap-2 border-t border-ink/10 pt-5 text-xs text-ink/55 sm:flex-row sm:items-center sm:justify-between">
          <p>Made for Boston rides, big and small.</p>
          <p>Preview interface · No live transit data yet</p>
        </footer>
      </div>
    </main>
  )
}

export default App
