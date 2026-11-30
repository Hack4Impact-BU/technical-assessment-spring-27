export function BrandHeader() {
  return (
    <header className="mx-auto flex max-w-3xl flex-col items-center text-center">
      <div className="relative flex h-12 w-12 items-center justify-center rounded-full bg-ink text-xl font-bold text-white shadow-md">
        <span aria-hidden="true" className="absolute inset-1 rounded-full border border-coconut/40" />
        <svg
          aria-hidden="true"
          className="relative h-7 w-7"
          fill="none"
          viewBox="0 0 32 32"
        >
          <rect
            x="6"
            y="4"
            width="20"
            height="21"
            rx="6"
            fill="currentColor"
          />
          <rect
            x="9"
            y="8"
            width="5"
            height="6"
            rx="1"
            fill="var(--color-ink)"
          />
          <rect
            x="18"
            y="8"
            width="5"
            height="6"
            rx="1"
            fill="var(--color-ink)"
          />
          <path
            d="M10 18h12M11 25l-2 3m12-3 2 3M7 29h18"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.8"
          />
        </svg>
        <span
          aria-hidden="true"
          className="absolute -bottom-0.5 -right-0.5 h-4 w-4 rounded-full border-[3px] border-coconut bg-line-red"
        />
      </div>
      <h1 className="mt-2 font-display text-4xl font-medium tracking-tight sm:text-5xl">
        KANJI MBTA Tracker
      </h1>
      <p className="mt-3 max-w-xl text-sm leading-6 text-ink/65 sm:text-base">
        Follow a line, explore its stops, and see what&apos;s coming next. Click on a stop to save it to your pinned list.
      </p>
    </header>
  )
}
