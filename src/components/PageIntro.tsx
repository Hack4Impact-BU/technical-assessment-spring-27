import { transitLines } from '../data/transitLines'

export function PageIntro() {
  return (
    <section className="mt-10 grid gap-6 border-b border-ink/10 pb-8 md:grid-cols-[1fr_auto] md:items-end">
      <div className="max-w-2xl">
        <p className="section-eyebrow mb-3">Your ride, at a glance</p>
        <h2 className="text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl">
          A little less chaos.
          <br />
          A lot more clarity.
        </h2>
        <p className="mt-4 max-w-xl text-sm leading-6 text-ink/70 sm:text-base">
          A calmer way to follow Boston&apos;s trains, check a stop, and plan
          what comes next.
        </p>
      </div>

      <div
        aria-label="MBTA line colors"
        className="flex flex-wrap items-center gap-2 md:justify-end"
      >
        {transitLines.map((line) => (
          <span
            key={line.id}
            aria-label={line.name}
            className="h-2.5 w-8 rounded-full"
            style={{ backgroundColor: line.color }}
            title={line.name}
          />
        ))}
      </div>
    </section>
  )
}
