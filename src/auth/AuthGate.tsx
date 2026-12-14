// @refresh reset
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Database, Loader2, RefreshCw } from 'lucide-react'
import { api, onSessionLocked, session } from '../api'
import { AuthContext } from './context'
import { LoginScreen, SetupScreen } from './LockScreen'
import { useT, type Key, type Vars } from '../i18n'

interface Status {
  pinSet: boolean
  authenticated: boolean
  autoLockMinutes: number
  lockedFor: number
}

const ACTIVITY_EVENTS = ['pointerdown', 'keydown', 'wheel', 'touchstart', 'mousemove'] as const

/** Shows the PIN setup / unlock screens and only renders the app once unlocked. */
export function AuthGate({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status | null>(null)
  const [error, setError] = useState<string | null>(null)
  // Kept as a message key so it follows language changes while shown.
  const [notice, setNotice] = useState<{ key: Key; vars?: Vars } | null>(null)
  const { t } = useT()
  const lastActive = useRef(Date.now())

  const refresh = useCallback(async () => {
    setError(null)
    try {
      const s = await api<Status>('/auth/status')
      if (!s.authenticated) session.clear()
      setStatus(s)
    } catch (e) {
      setError((e as Error).message)
    }
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  const lock = useCallback((message?: { key: Key; vars?: Vars }) => {
    api('/auth/logout', 'POST').catch(() => {})
    session.clear()
    setNotice(message ?? null)
    setStatus((s) => (s ? { ...s, authenticated: false, lockedFor: 0 } : s))
  }, [])

  // Server rejected the session (expired, or PIN changed elsewhere).
  useEffect(() => {
    onSessionLocked(() => {
      setNotice({ key: 'auth.sessionEnded' })
      setStatus((s) => (s ? { ...s, authenticated: false, lockedFor: 0 } : s))
    })
    return () => onSessionLocked(null)
  }, [])

  // Auto-lock after inactivity.
  const unlocked = !!status?.authenticated
  const minutes = status?.autoLockMinutes ?? 0
  useEffect(() => {
    if (!unlocked || minutes <= 0) return
    lastActive.current = Date.now()
    const mark = () => (lastActive.current = Date.now())
    ACTIVITY_EVENTS.forEach((ev) => window.addEventListener(ev, mark, { passive: true }))
    const check = () => {
      if (Date.now() - lastActive.current > minutes * 60_000) lock({ key: 'auth.lockedIdle', vars: { count: minutes } })
    }
    const timer = setInterval(check, 10_000)
    document.addEventListener('visibilitychange', check)
    return () => {
      ACTIVITY_EVENTS.forEach((ev) => window.removeEventListener(ev, mark))
      clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
    }
  }, [unlocked, minutes, lock])

  const ctx = useMemo(
    () => ({
      lock: () => lock(),
      autoLockMinutes: minutes,
      setAutoLockMinutes: (m: number) => setStatus((s) => (s ? { ...s, autoLockMinutes: m } : s)),
    }),
    [lock, minutes],
  )

  if (!status) {
    return (
      <div className="grid min-h-screen place-items-center p-6">
        {error ? (
          <div className="flex max-w-sm flex-col items-center gap-4 text-center">
            <div className="grid size-12 place-items-center rounded-ds bg-ink text-accent">
              <Database className="size-5" />
            </div>
            <div>
              <h1 className="text-lg font-semibold tracking-[-0.02em]">{t('err.cantReach')}</h1>
              <p className="mt-1 text-sm text-muted">{error}</p>
            </div>
            <button type="button" className="btn primary" onClick={refresh}>
              <RefreshCw /> {t('common.tryAgain')}
            </button>
          </div>
        ) : (
          <Loader2 className="size-6 animate-spin text-muted" aria-label={t('common.loading')} />
        )}
      </div>
    )
  }

  const unlock = () => {
    setNotice(null)
    refresh()
  }
  if (!status.pinSet) return <SetupScreen onDone={unlock} />
  if (!status.authenticated) return <LoginScreen notice={notice && t(notice.key, notice.vars)} initialLockout={status.lockedFor} onUnlocked={unlock} />
  return <AuthContext.Provider value={ctx}>{children}</AuthContext.Provider>
}
