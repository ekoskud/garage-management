// "Hide amounts", shared by every NyuciYuk Suite app on this origin (like the theme and the language).
// - Stored in localStorage "suite-hide" ("1" / "0", default "0"); same semantics as privacy.js in the vanilla apps.
// - Follows changes made in other tabs/apps through the `storage` event.
// - One-time migration: Balance Sheet's old "bs.hide" key is copied over when "suite-hide" is unset.
//   It is left in place (for a rollback) but never written again.
// - Components format money with useMoney(), which re-renders them when the setting changes. The plain formatters
//   in data.ts and the PDF / CSV exports always contain the real amounts.
import { useSyncExternalStore } from 'react'
import { formatCompact, formatIDR } from './data'

export const MASK = '••••••'
const KEY = 'suite-hide'
const LEGACY_KEY = 'bs.hide'

function read(): boolean {
  try {
    let v = localStorage.getItem(KEY)
    if (v === null) {
      const legacy = localStorage.getItem(LEGACY_KEY)
      if (legacy === '1' || legacy === '0') {
        v = legacy
        localStorage.setItem(KEY, v)
      }
    }
    return v === '1'
  } catch {
    return false
  }
}

const listeners = new Set<() => void>()
let current = read()

function emit() {
  listeners.forEach((fn) => fn())
}

export function setHidden(hidden: boolean) {
  if (hidden === current) return
  current = hidden
  try {
    localStorage.setItem(KEY, hidden ? '1' : '0')
  } catch {
    // Storage can be unavailable (private mode); the choice still applies to this page.
  }
  emit()
}

function recheck() {
  const v = read()
  if (v !== current) {
    current = v
    emit()
  }
}

// Another tab, or another suite app on this origin, changed the setting.
window.addEventListener('storage', (e) => {
  if (e.key === KEY || e.key === null) recheck()
})
// A page restored by the Back button (back/forward cache) missed the events sent while it was frozen.
window.addEventListener('pageshow', (e) => {
  if (e.persisted) recheck()
})

const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}
const snapshot = () => current

/** Whether amounts are hidden right now, shared by every toggle on the page. */
export const useHidden = () => useSyncExternalStore(subscribe, snapshot, snapshot)

const shown = { formatIDR, formatCompact }
const masked: typeof shown = { formatIDR: () => MASK, formatCompact: () => MASK }

/** Money formatters for anything shown on screen: they return the mask while amounts are hidden. */
export function useMoney() {
  const hidden = useHidden()
  return hidden ? masked : shown
}
