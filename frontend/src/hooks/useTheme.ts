// useTheme.ts — light/dark theme, remembered in localStorage.
// The colors live in CSS: we only set <html data-theme="dark">, and index.css swaps
// every color variable (the map and charts are styled from CSS too).

import { useEffect, useState } from 'react'

type Theme = 'light' | 'dark'
const STORAGE_KEY = 'chaos-meter:theme'

function initialTheme(): Theme {
  let saved: string | null = null
  try {
    saved = localStorage.getItem(STORAGE_KEY)
  } catch {
    // storage blocked (e.g. private mode): fall through
  }
  // No saved choice → follow the operating system's setting.
  const theme = saved === 'light' || saved === 'dark' ? saved : matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  document.documentElement.dataset.theme = theme // apply immediately so the first paint has the right colors
  return theme
}

export function useTheme() {
  const [theme, setTheme] = useState<Theme>(initialTheme) // passing the function = it only runs once

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try {
      localStorage.setItem(STORAGE_KEY, theme)
    } catch {
      // ignore: remembering the theme is a nice-to-have
    }
  }, [theme])

  return { theme, toggleTheme: () => setTheme(theme === 'light' ? 'dark' : 'light') }
}
