// useSavedStations.ts — the user's bookmarked "My Commute" stations, saved in localStorage.
//
// localStorage is a tiny key/value store built into every browser. It survives page reloads
// and closing the tab, but lives only on this device/browser (no account needed).
// It only stores strings, so we JSON.stringify the array on the way in and JSON.parse it on the way out.

import { useEffect, useState } from 'react'

const STORAGE_KEY = 'chaos-meter:saved-stations'
export const MAX_SAVED = 6

function readSaved(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return [] // storage blocked (private mode) or corrupted → start empty
  }
}

export function useSavedStations() {
  // Passing a function to useState = "lazy initial state": readSaved runs only on the first render.
  const [savedIds, setSavedIds] = useState<string[]>(readSaved)

  // Whenever the list changes, write it back to localStorage.
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(savedIds))
    } catch {
      // ignore: saving is a nice-to-have
    }
  }, [savedIds])

  const add = (id: string) =>
    setSavedIds((prev) => (prev.includes(id) || prev.length >= MAX_SAVED ? prev : [...prev, id]))
  const remove = (id: string) => setSavedIds((prev) => prev.filter((x) => x !== id))

  return { savedIds, add, remove }
}
