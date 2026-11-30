// format.ts — small helpers that turn raw API values into human-friendly text.

/** "STATION_CLOSURE" → "Station closure" */
export function humanize(value: string): string {
  const text = value.replace(/_/g, ' ').toLowerCase()
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** Vehicle status codes → short labels. */
export const STATUS_LABEL = { STOPPED_AT: 'Stopped', INCOMING_AT: 'Arriving', IN_TRANSIT_TO: 'Moving' }

/** A past time → "just now", "12s ago", "3m ago", "5h ago", "4d ago". */
export function timeAgo(from: Date | string, now: Date): string {
  const seconds = Math.round((now.getTime() - new Date(from).getTime()) / 1000)
  if (seconds < 5) return 'just now'
  if (seconds < 60) return `${seconds}s ago`
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`
  if (seconds < 172800) return `${Math.floor(seconds / 3600)}h ago`
  return `${Math.floor(seconds / 86400)}d ago`
}

/** A future time → "Now", "45 sec", "6 min". */
export function countdown(time: string, now: Date): string {
  const seconds = Math.round((new Date(time).getTime() - now.getTime()) / 1000)
  if (seconds <= 30) return 'Now'
  if (seconds < 60) return `${seconds} sec`
  return `${Math.round(seconds / 60)} min`
}

/** ISO date → "Dec 10, 3:00 AM" */
export const shortDateTime = (iso: string) =>
  new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
