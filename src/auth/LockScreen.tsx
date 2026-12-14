import { useEffect, useRef, useState, type FormEvent, type ReactNode, type RefObject } from 'react'
import { ArrowRight, Lock } from 'lucide-react'
import { ApiError, PIN_LENGTH, api, pinProblem, session } from '../api'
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

/**
 * 6-digit PIN field, the same as in Balance Sheet and Kartu Kredit: masked, numeric keyboard on
 * phones, digits only.
 */
function PinField({
  id,
  label,
  value,
  onChange,
  autoComplete,
  inputRef,
  disabled,
  invalid,
}: {
  id: string
  label: string
  value: string
  onChange: (v: string) => void
  autoComplete: 'current-password' | 'new-password'
  inputRef?: RefObject<HTMLInputElement | null>
  disabled?: boolean
  invalid?: boolean
}) {
  const { t } = useT()
  return (
    <div className="flex min-w-0 flex-col">
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      <input
        ref={inputRef}
        id={id}
        className={`input pin ${invalid ? 'animate-[shake_0.35s]' : ''}`}
        type="password"
        inputMode="numeric"
        pattern={`[0-9]{${PIN_LENGTH}}`}
        minLength={PIN_LENGTH}
        maxLength={PIN_LENGTH}
        autoComplete={autoComplete}
        title={t('auth.sixDigits')}
        placeholder={'\u2022'.repeat(PIN_LENGTH)}
        spellCheck={false}
        required
        disabled={disabled}
        aria-invalid={invalid || undefined}
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, PIN_LENGTH))}
      />
    </div>
  )
}

/** Shakes the field briefly after a wrong PIN. */
function useShake(): [boolean, () => void] {
  const [shake, setShake] = useState(false)
  return [shake, () => {
    setShake(true)
    setTimeout(() => setShake(false), 400)
  }]
}

export function LoginScreen({ notice, initialLockout, onUnlocked }: { notice?: string | null; initialLockout: number; onUnlocked: () => void }) {
  const [pin, setPin] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [shake, startShake] = useShake()
  const [busy, setBusy] = useState(false)
  const [wait, setWait] = useState(initialLockout)
  const input = useRef<HTMLInputElement>(null)
  const { t } = useT()

  useEffect(() => {
    if (wait <= 0) return
    const timer = setTimeout(() => setWait((w) => w - 1), 1000)
    return () => clearTimeout(timer)
  }, [wait])
  // The field is disabled while locked out; give focus back once it can be used again.
  useEffect(() => {
    if (!busy && wait <= 0) input.current?.focus()
  }, [busy, wait])

  const submit = async (value: string) => {
    if (busy || wait > 0) return
    if (value.length !== PIN_LENGTH) {
      setError(tNow('pin.ruleLength', { count: PIN_LENGTH }))
      input.current?.focus()
      return
    }
    setBusy(true)
    try {
      const { token } = await api<{ token: string }>('/auth/login', 'POST', { pin: value })
      session.set(token)
      onUnlocked()
    } catch (e) {
      const err = e as ApiError
      setError(err.message)
      if (err.retryAfter) setWait(err.retryAfter)
      setPin('')
      startShake()
    } finally {
      setBusy(false)
    }
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    void submit(pin)
  }
  const message = wait > 0 ? t('auth.tooMany', { count: wait }) : error
  return (
    <AuthShell title={t('auth.lockedTitle')} subtitle={notice ?? t('auth.unlockHint')}>
      <form className="auth-form" onSubmit={onSubmit} noValidate>
        <PinField
          id="auth-pin"
          label={t('auth.pin')}
          value={pin}
          inputRef={input}
          autoComplete="current-password"
          disabled={busy || wait > 0}
          invalid={shake}
          onChange={(v) => {
            setPin(v)
            if (error && v) setError(null)
            // Unlock as soon as six digits are typed, like the other suite apps.
            if (v.length === PIN_LENGTH) void submit(v)
          }}
        />
        <p className="form-error" role="alert" hidden={!message}>
          {message}
        </p>
        <button type="submit" className="btn primary full" disabled={busy || wait > 0}>
          {t('auth.unlock')} <ArrowRight />
        </button>
      </form>
    </AuthShell>
  )
}

export function SetupScreen({ onDone }: { onDone: () => void }) {
  const [pin, setPin] = useState('')
  const [pin2, setPin2] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [bad, setBad] = useState<'pin' | 'pin2' | null>(null)
  const [busy, setBusy] = useState(false)
  const first = useRef<HTMLInputElement>(null)
  const second = useRef<HTMLInputElement>(null)
  const { t } = useT()

  useEffect(() => first.current?.focus(), [])

  const fail = (msg: string, field: 'pin' | 'pin2') => {
    setError(msg)
    setBad(field)
    setTimeout(() => setBad(null), 400)
    ;(field === 'pin' ? first : second).current?.focus()
  }

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    const problem = pinProblem(pin)
    if (problem) return fail(tNow(problem, { count: PIN_LENGTH }), 'pin')
    if (pin !== pin2) return fail(tNow('auth.pinMismatch'), 'pin2')
    setBusy(true)
    try {
      const { token } = await api<{ token: string }>('/auth/setup', 'POST', { pin })
      session.set(token)
      onDone()
    } catch (err) {
      fail((err as Error).message, 'pin')
    } finally {
      setBusy(false)
    }
  }

  const edit = (set: (v: string) => void) => (v: string) => {
    set(v)
    if (error) setError(null)
  }
  return (
    <AuthShell title={t('auth.createTitle')} subtitle={t('auth.createHint')}>
      <form className="auth-form" onSubmit={onSubmit} noValidate>
        <PinField id="auth-pin" label={t('auth.newPin')} value={pin} inputRef={first} autoComplete="new-password" disabled={busy} invalid={bad === 'pin'} onChange={edit(setPin)} />
        <PinField id="auth-pin2" label={t('auth.confirmPin')} value={pin2} inputRef={second} autoComplete="new-password" disabled={busy} invalid={bad === 'pin2'} onChange={edit(setPin2)} />
        <p className="form-error" role="alert" hidden={!error}>
          {error}
        </p>
        <button type="submit" className="btn primary full" disabled={busy}>
          {t('auth.savePin')} <ArrowRight />
        </button>
      </form>
    </AuthShell>
  )
}
