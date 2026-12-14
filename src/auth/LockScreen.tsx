import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Lock } from 'lucide-react'
import { ApiError, PIN_LENGTH, api, pinProblem, session } from '../api'
import { PinPad } from './PinPad'
import { BrandMark, BrandName, HubLink, LangButton, ThemeButton } from '../components/chrome'
import { t as tNow, useT } from '../i18n'

/** Ledger Suite login layout: brand art on the left, PIN pane on the right. */
export function AuthShell({ title, subtitle, children }: { title: string; subtitle: ReactNode; children: ReactNode }) {
  const { t } = useT()
  return (
    <div className="auth-wrap">
      <div className="auth-art" aria-hidden="true">
        <div className="art-card a1" />
        <div className="art-card a2">
          <span className="art-l">{t('auth.artLabel')}</span>
          <span className="art-plate">D 1987 XYZ</span>
          <div className="art-bars">
            <i style={{ height: '34%' }} />
            <i style={{ height: '58%' }} />
            <i style={{ height: '26%' }} />
            <i style={{ height: '80%' }} />
            <i className="hi" style={{ height: '100%' }} />
            <i style={{ height: '46%' }} />
          </div>
        </div>
        <div className="art-copy">
          <p className="eyebrow">{t('auth.eyebrow')}</p>
          <p className="art-title">
            <span>{t('auth.tag1')}</span>
            <span>{t('auth.tag2')}</span>
          </p>
        </div>
      </div>
      <main className="auth-pane">
        <div className="auth-top">
          <div className="brand">
            <BrandMark />
            <BrandName />
          </div>
          <div className="auth-tools">
            <HubLink />
            <ThemeButton />
            <LangButton />
          </div>
        </div>
        <div className="auth">
          <div className="auth-head">
            <h1>{title}</h1>
            <div className="hint" aria-live="polite">
              {subtitle}
            </div>
          </div>
          {children}
        </div>
        <p className="auth-foot">
          <Lock aria-hidden="true" /> {t('auth.foot')}
        </p>
      </main>
    </div>
  )
}

export function LoginScreen({ notice, initialLockout, onUnlocked }: { notice?: string | null; initialLockout: number; onUnlocked: () => void }) {
  const [pin, setPin] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [shake, setShake] = useState(false)
  const [busy, setBusy] = useState(false)
  const [wait, setWait] = useState(initialLockout)
  const { t } = useT()

  useEffect(() => {
    if (wait <= 0) return
    const t = setTimeout(() => setWait((w) => w - 1), 1000)
    return () => clearTimeout(t)
  }, [wait])

  const submit = useCallback(async (pin: string) => {
    if (busy || pin.length !== PIN_LENGTH) return
    setBusy(true)
    try {
      const { token } = await api<{ token: string }>('/auth/login', 'POST', { pin })
      session.set(token)
      onUnlocked()
    } catch (e) {
      const err = e as ApiError
      setError(err.message)
      if (err.retryAfter) setWait(err.retryAfter)
      setShake(true)
      setTimeout(() => {
        setShake(false)
        setPin('')
      }, 400)
    } finally {
      setBusy(false)
    }
  }, [busy, onUnlocked])

  const subtitle = wait > 0 ? t('auth.tooMany', { count: wait }) : (error ?? notice ?? t('auth.unlockHint'))
  return (
    <AuthShell title={t('auth.lockedTitle')} subtitle={<span className={error || wait ? 'font-medium text-bad' : ''}>{subtitle}</span>}>
      <PinPad
        value={pin}
        onChange={(v) => {
          setPin(v)
          if (error && v) setError(null)
        }}
        onSubmit={submit}
        disabled={busy || wait > 0}
        error={shake}
      />
    </AuthShell>
  )
}

export function SetupScreen({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState<'create' | 'confirm'>('create')
  const [first, setFirst] = useState('')
  const [pin, setPin] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [shake, setShake] = useState(false)
  const [busy, setBusy] = useState(false)
  const { t } = useT()

  const fail = (msg: string, restart = false) => {
    setError(msg)
    setShake(true)
    setTimeout(() => {
      setShake(false)
      setPin('')
      if (restart) {
        setFirst('')
        setStep('create')
      }
    }, 400)
  }

  const submit = useCallback(async (pin: string) => {
    if (busy || pin.length !== PIN_LENGTH) return
    if (step === 'create') {
      const problem = pinProblem(pin)
      if (problem) return fail(tNow(problem, { count: PIN_LENGTH }))
      setFirst(pin)
      setPin('')
      setError(null)
      setStep('confirm')
      return
    }
    if (pin !== first) return fail(tNow('auth.mismatchRestart'), true)
    setBusy(true)
    try {
      const { token } = await api<{ token: string }>('/auth/setup', 'POST', { pin })
      session.set(token)
      onDone()
    } catch (e) {
      fail((e as Error).message, true)
    } finally {
      setBusy(false)
    }
  }, [busy, step, first, onDone])

  return (
    <AuthShell
      title={step === 'create' ? t('auth.createTitle') : t('auth.confirmTitle')}
      subtitle={
        error ? (
          <span className="font-medium text-bad">{error}</span>
        ) : step === 'create' ? (
          t('auth.createHint')
        ) : (
          t('auth.confirmHint')
        )
      }
    >
      <PinPad
        value={pin}
        onChange={(v) => {
          setPin(v)
          if (error && v) setError(null)
        }}
        onSubmit={submit}
        disabled={busy}
        error={shake}
      />
      <div className="steps" aria-hidden="true">
        {(['create', 'confirm'] as const).map((s) => (
          <span key={s} className={step === s ? 'on' : ''} />
        ))}
      </div>
    </AuthShell>
  )
}
