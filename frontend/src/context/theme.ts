// theme.ts — the light/dark theme "context" + the hook components use to read it.
//
// React Context = a way to share a value with ANY component below a Provider,
// without passing it down as props through every layer ("prop drilling").
// The Provider component lives in ThemeProvider.tsx.

import { createContext, useContext } from 'react'

export type Theme = 'light' | 'dark'

export interface ThemeValue {
  theme: Theme
  toggleTheme: () => void
}

export const ThemeContext = createContext<ThemeValue | null>(null)

/** Read the current theme from any component: const { theme, toggleTheme } = useTheme() */
export function useTheme(): ThemeValue {
  const value = useContext(ThemeContext)
  if (!value) throw new Error('useTheme must be used inside <ThemeProvider>')
  return value
}
