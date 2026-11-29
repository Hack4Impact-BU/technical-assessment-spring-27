export function BrandHeader() {
  return (
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-ink text-xl font-bold text-white">
          T
          <span
            aria-hidden="true"
            className="absolute -bottom-0.5 -right-0.5 h-4 w-4 rounded-full border-[3px] border-coconut bg-line-red"
          />
        </div>
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-ink/55">
            Greater Boston transit
          </p>
          <h1 className="text-lg font-semibold tracking-tight sm:text-xl">
            Kanji MBTA Tracker
          </h1>
        </div>
      </div>

      <div className="inline-flex items-center gap-2 rounded-full border border-ink/10 bg-paper/70 px-3 py-2 text-xs font-medium text-ink/70">
        <span aria-hidden="true" className="h-2 w-2 rounded-full bg-amber-500" />
        Preview · MBTA data not connected
      </div>
    </header>
  )
}
