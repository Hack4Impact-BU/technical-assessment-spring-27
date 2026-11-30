// useNow.ts — returns the current time and re-renders every `intervalMs`.
// Used for ticking countdowns ("3 min") and "updated 12s ago" labels.

import { useEffect, useState } from 'react'

export function useNow(intervalMs = 1000): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), intervalMs)
    return () => clearInterval(timer)
  }, [intervalMs])
  return now
}
