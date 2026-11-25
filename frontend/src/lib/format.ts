// format.ts — small helpers that turn raw API values into human-friendly text.

/** "STATION_CLOSURE" → "Station closure" */
export function humanize(value: string): string {
  const lower = value.replace(/_/g, ' ').toLowerCase()
  return lower.charAt(0).toUpperCase() + lower.slice(1)
}

/** Vehicle status → readable phrase that reads well before a stop name. */
export function statusPhrase(status: string): string {
  switch (status) {
    case 'STOPPED_AT':
      return 'Stopped at'
    case 'INCOMING_AT':
      return 'Arriving at'
    default:
      return 'Heading to'
  }
}

/** Seconds since a timestamp → "just now", "12s ago", "3m ago". */
export function timeAgo(from: Date | string, now: Date): string {
  const seconds = Math.max(0, Math.round((now.getTime() - new Date(from).getTime()) / 1000))
  if (seconds < 5) return 'just now'
  if (seconds < 60) return `${seconds}s ago`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 48) return `${hours}h ago`
  return `${Math.floor(hours / 24)}d ago`
}

/** Arrival countdown → "Now", "45 sec", "6 min". */
export function countdown(time: string, now: Date): string {
  const seconds = Math.round((new Date(time).getTime() - now.getTime()) / 1000)
  if (seconds <= 30) return 'Now'
  if (seconds < 60) return `${seconds} sec`
  return `${Math.round(seconds / 60)} min`
}

/** "2026-12-10T03:00:00-05:00" → "Dec 10, 3:00 AM" */
export function shortDateTime(iso: string): string {
  return new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
}

/** Meters per second → miles per hour. */
export function mph(metersPerSecond: number): number {
  return Math.round(metersPerSecond * 2.237)
}
