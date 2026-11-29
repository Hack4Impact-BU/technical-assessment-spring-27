import { type KeyboardEvent } from 'react'

const views = [
  { id: 'map', label: 'Live map' },
  { id: 'schedule', label: 'Schedules' },
] as const

export type TrackerView = (typeof views)[number]['id']

type TrackerTabsProps = {
  activeView: TrackerView
  onChange: (view: TrackerView) => void
}

export function TrackerTabs({ activeView, onChange }: TrackerTabsProps) {
  function handleKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    currentIndex: number,
  ) {
    let nextIndex: number

    switch (event.key) {
      case 'ArrowRight':
        nextIndex = (currentIndex + 1) % views.length
        break
      case 'ArrowLeft':
        nextIndex = (currentIndex - 1 + views.length) % views.length
        break
      case 'Home':
        nextIndex = 0
        break
      case 'End':
        nextIndex = views.length - 1
        break
      default:
        return
    }

    event.preventDefault()
    const nextView = views[nextIndex]

    if (nextView) {
      onChange(nextView.id)
      document.getElementById(`tab-${nextView.id}`)?.focus()
    }
  }

  return (
    <div
      aria-label="Tracker views"
      className="inline-flex rounded-2xl border border-ink/10 bg-paper/60 p-1.5"
      role="tablist"
    >
      {views.map((view, index) => {
        const isSelected = activeView === view.id

        return (
          <button
            key={view.id}
            aria-controls={`panel-${view.id}`}
            aria-selected={isSelected}
            className={`rounded-xl px-5 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-line-blue ${
              isSelected
                ? 'bg-ink text-white shadow-sm'
                : 'text-ink/65 hover:bg-white/70 hover:text-ink'
            }`}
            id={`tab-${view.id}`}
            onClick={() => onChange(view.id)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            role="tab"
            tabIndex={isSelected ? 0 : -1}
            type="button"
          >
            {view.label}
          </button>
        )
      })}
    </div>
  )
}
