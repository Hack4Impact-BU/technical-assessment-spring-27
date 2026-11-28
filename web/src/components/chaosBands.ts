import type { Band } from '../domain/chaos'

/** Green, amber, orange, red: a step for each band, always beside the band in words. */
export const BAND_CLASS: Record<Band, string> = {
  smooth: 'text-ok',
  minor: 'text-warn',
  moderate: 'text-accent',
  high: 'text-danger',
  critical: 'text-danger',
}
