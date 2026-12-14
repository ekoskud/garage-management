// Light / Dark / System theme, stored on this device. index.html applies the saved value before first paint.
import { useEffect, useState } from 'react'

export type Theme = 'system' | 'light' | 'dark'
export const THEMES: Theme[] = ['system', 'light', 'dark']
const KEY = 'garasi-theme'

function read(): Theme {
  try {
    const t = localStorage.getItem(KEY)
    return t === 'light' || t === 'dark' ? t : 'system'
  } catch {
    return 'system'
  }
}

function apply(t: Theme) {
  if (t === 'system') document.documentElement.removeAttribute('data-theme')
  else document.documentElement.setAttribute('data-theme', t)
}

const listeners = new Set<(t: Theme) => void>()
let current: Theme = read()

export function setTheme(t: Theme) {
  current = t
  try {
    if (t === 'system') localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, t)
  } catch {
    // Storage can be unavailable (private mode); the choice still applies to this page.
  }
  apply(t)
  listeners.forEach((fn) => fn(t))
}

/** Current theme preference, shared by every toggle on the page. */
export function useTheme() {
  const [theme, set] = useState(current)
  useEffect(() => {
    listeners.add(set)
    return () => {
      listeners.delete(set)
    }
  }, [])
  return theme
}
