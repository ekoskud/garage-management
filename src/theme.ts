// Light / Dark / System theme, shared by every Ledger Suite app on this origin (like the language).
// - Stored in localStorage "suite-theme" ("system" / "light" / "dark"). index.html applies it before first paint.
// - Follows changes made in other tabs/apps through the `storage` event.
// - One-time migration: the old per-app "garasi-theme" key is copied over when "suite-theme" is unset.
//   It is left in place (for a rollback) but never written again.
import { useEffect, useState } from 'react'

export type Theme = 'system' | 'light' | 'dark'
export const THEMES: Theme[] = ['system', 'light', 'dark']
const KEY = 'suite-theme'
const LEGACY_KEY = 'garasi-theme'

const parse = (v: string | null): Theme => (v === 'light' || v === 'dark' ? v : 'system')

function read(): Theme {
  try {
    let v = localStorage.getItem(KEY)
    if (v === null) {
      const legacy = localStorage.getItem(LEGACY_KEY)
      if (legacy !== null) {
        v = parse(legacy)
        localStorage.setItem(KEY, v)
      }
    }
    return parse(v)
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
apply(current)

function emit() {
  apply(current)
  listeners.forEach((fn) => fn(current))
}

export function setTheme(t: Theme) {
  current = t
  try {
    localStorage.setItem(KEY, t)
  } catch {
    // Storage can be unavailable (private mode); the choice still applies to this page.
  }
  emit()
}

// Another tab, or another suite app on this origin, changed the theme.
window.addEventListener('storage', (e) => {
  if (e.key !== KEY && e.key !== null) return
  const t = read()
  if (t !== current) {
    current = t
    emit()
  }
})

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
