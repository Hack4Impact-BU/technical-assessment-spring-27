import { Link } from 'react-router'
import { BAND_TEXT } from '../domain/chaos'
import { useChaosScores } from '../hooks/useChaosScores'
import { ANALYTICS_PATH, useViewParams } from '../hooks/useViewParams'
import { BAND_CLASS } from './chaosBands'

/**
 * The whole-subway Chaos Score as one compact row under the line status (DEC-062). Below
 * the official status, not above it: it is our own experimental number. Laid out like the
 * countdowns ("1 min"): the number large with its scale small beside it, the band in words
 * under it, coloured by band but never by colour alone. Opens the Chaos section of
 * Analytics, where every factor is explained, and says plainly when it cannot be worked
 * out rather than leaving an empty badge.
 */
export function SubwayChaos() {
  const scores = useChaosScores()
  const { search } = useViewParams()
  const network = scores?.network ?? null
  const value = network?.value ?? null
  const band = network?.band ?? null

  return (
    <section aria-label="Chaos score" className="px-4 pt-2 pb-1">
      <Link
        to={{ pathname: ANALYTICS_PATH, search, hash: 'chaos' }}
        className="border-border bg-card hover:bg-chip/60 flex items-center justify-between gap-2 rounded-lg border px-3 py-2"
      >
        <span className="min-w-0">
          <span className="text-fg block text-[13px] font-semibold">Subway chaos</span>
          <span className="text-fg-muted block text-[11px]">
            {value !== null
              ? `Experimental${network?.provisional ? ', provisional' : ''} ›`
              : network === null
                ? 'Loading…'
                : 'Not enough live data yet ›'}
          </span>
        </span>
        {value !== null && band && (
          <span className={`shrink-0 text-right leading-none font-bold ${BAND_CLASS[band]}`}>
            <span className="block">
              <span className="text-xl">{value}</span>
              <span className="ml-0.5 text-xs font-semibold">/100</span>
            </span>
            <span className="mt-1 block text-[11px] font-semibold">{BAND_TEXT[band]}</span>
            <span className="sr-only">
              {`Whole-subway chaos score ${value} out of 100, ${BAND_TEXT[band]}`}
            </span>
          </span>
        )}
      </Link>
    </section>
  )
}
