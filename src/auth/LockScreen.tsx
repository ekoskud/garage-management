import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { House, Warehouse } from 'lucide-react'
import { ApiError, PIN_LENGTH, api, pinProblem, session } from '../api'
import { PinPad } from './PinPad'
import { useHubUrl } from '../hub'

function Shell({ title, subtitle, children }: { title: string; subtitle: ReactNode; children: ReactNode }) {
  const hubUrl = useHubUrl()
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-10 bg-ink px-6 py-12 text-paper">
      <div className="flex flex-col items-center gap-4 text-center">
        <div className="grid size-12 place-items-center rounded-2xl bg-accent text-ink">
          <Warehouse className="size-6" />
        </div>
        <div>
          <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
          <div className="mt-1.5 min-h-5 text-sm text-paper/55">{subtitle}</div>
        </div>
      </div>
      {children}
      {hubUrl && (
        <a href={hubUrl} className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-paper/70 transition hover:bg-white/5 hover:text-paper">
          <House className="size-4" /> Dashboard
        </a>
      )}
    </div>
  )
}

export function LoginScreen({ notice, initialLockout, onUnlocked }: { notice?: string | null; initialLockout: number; onUnlocked: () => void }) {
  const [pin, setPin] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [shake, setShake] = useState(false)
  const [busy, setBusy] = useState(false)
  const [wait, setWait] = useState(initialLockout)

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

  const subtitle = wait > 0 ? `Too many wrong attempts. Try again in ${wait}s.` : (error ?? notice ?? 'Enter your PIN to unlock')
  return (
    <Shell title="Garasi is locked" subtitle={<span className={error || wait ? 'text-[#ff8a80]' : ''}>{subtitle}</span>}>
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
    </Shell>
  )
}

export function SetupScreen({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState<'create' | 'confirm'>('create')
  const [first, setFirst] = useState('')
  const [pin, setPin] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [shake, setShake] = useState(false)
  const [busy, setBusy] = useState(false)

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
      if (problem) return fail(problem)
      setFirst(pin)
      setPin('')
      setError(null)
      setStep('confirm')
      return
    }
    if (pin !== first) return fail("PINs didn't match. Start again.", true)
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
    <Shell
      title={step === 'create' ? 'Create a PIN' : 'Confirm your PIN'}
      subtitle={
        error ? (
          <span className="text-[#ff8a80]">{error}</span>
        ) : step === 'create' ? (
          'Choose 6 digits. You will need it every time you open Garasi.'
        ) : (
          'Enter the same PIN again'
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
      <div className="flex gap-2">
        {(['create', 'confirm'] as const).map((s) => (
          <span key={s} className={`h-1 w-8 rounded-full ${step === s ? 'bg-accent' : 'bg-paper/20'}`} />
        ))}
      </div>
    </Shell>
  )
}
