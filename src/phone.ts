// Phone layout: below the width where the bottom dock appears (see index.css), tables would scroll sideways and
// hide the amounts, so the same data is shown as lists.
import { useSyncExternalStore } from 'react'

const mq = typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia('(max-width: 899px)') : null

const subscribe = (fn: () => void) => {
  mq?.addEventListener('change', fn)
  return () => mq?.removeEventListener('change', fn)
}

export const usePhone = () =>
  useSyncExternalStore(
    subscribe,
    () => mq?.matches ?? false,
    () => false,
  )
