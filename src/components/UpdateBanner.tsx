// "A new version is available": shown when the server has a newer front end than the one this page runs.
// An installed app resumes the page it still has in memory, so it would otherwise keep running old code.
// Same behaviour and look as the hub and the other suite apps (keep in sync).
import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { useT } from '../i18n'

const CHECK_EVERY = 15 * 60_000
const MIN_GAP = 30_000
const TIMEOUT = 10_000
const SNOOZE = 30 * 60_000

/** Build id of this page, added to index.html by the server. Missing on the dev server: no checks then. */
const pageBuild = document.querySelector<HTMLMetaElement>('meta[name="suite-build"]')?.content

/** The build id the server has now, or null when it can't be told. Plain fetch: no session token, works while locked. */
async function liveBuild(): Promise<string | null> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT)
  try {
    const res = await fetch('./api/version', { cache: 'no-store', signal: ctrl.signal })
    const build: unknown = res.status === 200 ? (await res.json())?.build : null
    return typeof build === 'string' && /^[0-9a-f]{10}$/.test(build) ? build : null
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

export function UpdateBanner() {
  const { t } = useT()
  const [shown, setShown] = useState(false)
  const [reloading, setReloading] = useState(false)
  const [snoozedAt, setSnoozedAt] = useState<number | null>(null)
  const [found, setFound] = useState(false)

  // Look for an update until one is found.
  useEffect(() => {
    if (!pageBuild || found) return
    let alive = true
    let busy = false
    let last = -Infinity
    let postponed: ReturnType<typeof setTimeout> | undefined
    const check = async () => {
      if (busy || postponed || document.visibilityState !== 'visible') return
      // Too soon: check when the gap is over instead of dropping it. A phone that wakes up often fails its first
      // request and comes online a moment later.
      const wait = last + MIN_GAP - Date.now()
      if (wait > 0) {
        postponed = setTimeout(() => {
          postponed = undefined
          check()
        }, wait)
        return
      }
      busy = true
      last = Date.now()
      const build = await liveBuild()
      busy = false
      if (!alive || !build || build === pageBuild) return
      setFound(true)
      setShown(true)
    }
    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) check()
    }
    document.addEventListener('visibilitychange', check)
    window.addEventListener('pageshow', onPageShow)
    window.addEventListener('online', check)
    const timer = setInterval(check, CHECK_EVERY)
    return () => {
      alive = false
      document.removeEventListener('visibilitychange', check)
      window.removeEventListener('pageshow', onPageShow)
      window.removeEventListener('online', check)
      clearInterval(timer)
      clearTimeout(postponed)
    }
  }, [found])

  // After "Not now": back when the page becomes visible again, at least half an hour later.
  useEffect(() => {
    if (snoozedAt === null) return
    const wake = () => {
      if (document.visibilityState !== 'visible' || Date.now() - snoozedAt < SNOOZE) return
      setSnoozedAt(null)
      setShown(true)
    }
    document.addEventListener('visibilitychange', wake)
    window.addEventListener('pageshow', wake)
    return () => {
      document.removeEventListener('visibilitychange', wake)
      window.removeEventListener('pageshow', wake)
    }
  }, [snoozedAt])

  if (!shown) return null

  const reload = () => {
    setReloading(true)
    location.reload()
  }
  const later = () => {
    setShown(false)
    setSnoozedAt(Date.now())
  }
  return (
    <div id="update-banner" className="update-banner" role="status">
      <span>{t('update.text')}</span>
      <button type="button" className="btn primary" data-update="reload" disabled={reloading} onClick={reload}>
        {t('update.reload')}
      </button>
      <button type="button" className="update-later" data-update="later" aria-label={t('update.later')} title={t('update.later')} onClick={later}>
        <X aria-hidden="true" />
      </button>
    </div>
  )
}
