export function BrandHeader() {
  return (
    <header className="mx-auto flex max-w-3xl flex-col items-center text-center">
      <div className="relative flex h-12 w-12 items-center justify-center rounded-full bg-ink text-xl font-bold text-white shadow-md">
        <span aria-hidden="true" className="absolute inset-1 rounded-full border border-coconut/40" />
        <span className="relative">T</span>
        <span
          aria-hidden="true"
          className="absolute -bottom-0.5 -right-0.5 h-4 w-4 rounded-full border-[3px] border-coconut bg-line-red"
        />
      </div>
      <p className="section-eyebrow mt-4">Greater Boston · Transit field guide</p>
      <h1 className="mt-2 font-display text-4xl font-medium tracking-tight sm:text-5xl">
        Kanji MBTA Tracker
      </h1>
      <p className="mt-3 max-w-xl text-sm leading-6 text-ink/65 sm:text-base">
        Follow a line, explore its stops, and see what&apos;s coming next.
      </p>
      <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-ink/10 bg-paper/70 px-3 py-2 text-xs font-medium text-ink/70">
        <span aria-hidden="true" className="h-2 w-2 rounded-full bg-line-green" />
        MBTA V3 · Route layers
      </div>
    </header>
  )
}
