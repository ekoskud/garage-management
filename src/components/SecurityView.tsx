import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Check, Eye, EyeOff, KeyRound, Lock, LogOut, MonitorSmartphone, ShieldCheck, Timer, TriangleAlert } from 'lucide-react'
import { api, pinProblem, PIN_LENGTH } from '../api'
import { useAuth } from '../auth/context'
import { formatDate } from '../data'

const AUTO_LOCK = [
  { value: 5, label: '5 min' },
  { value: 15, label: '15 min' },
  { value: 30, label: '30 min' },
  { value: 60, label: '1 hour' },
  { value: 0, label: 'Never' },
]

interface Info {
  autoLockMinutes: number
  pinChangedAt: string | null
  activeSessions: number
}

function Card({ icon, title, description, children }: { icon: ReactNode; title: string; description: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-line bg-white">
      <div className="flex gap-4 border-b border-line px-6 py-5">
        <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-paper text-ink">{icon}</div>
        <div>
          <h2 className="text-sm font-semibold">{title}</h2>
          <p className="mt-0.5 text-sm text-muted">{description}</p>
        </div>
      </div>
      <div className="px-6 py-5">{children}</div>
    </section>
  )
}

function PinInput({
  label,
  value,
  onChange,
  show,
  hint,
  autoFocus,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  show: boolean
  hint?: ReactNode
  autoFocus?: boolean
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-xs font-medium text-muted">{label}</span>
      <input
        className="input font-mono tracking-[0.4em]"
        type={show ? 'text' : 'password'}
        inputMode="numeric"
        autoComplete="off"
        maxLength={PIN_LENGTH}
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, ''))}
        autoFocus={autoFocus}
        required
      />
      <span className="min-h-4 text-xs">{hint}</span>
    </label>
  )
}

export function SecurityView({ notify }: { notify: (text: string, error?: boolean) => void }) {
  const { lock, autoLockMinutes, setAutoLockMinutes } = useAuth()
  const [info, setInfo] = useState<Info | null>(null)
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const loadInfo = () =>
    api<Info>('/auth/info')
      .then(setInfo)
      .catch(() => {})
  useEffect(() => {
    loadInfo()
  }, [])

  const nextProblem = next ? pinProblem(next) : null
  const mismatch = confirm.length > 0 && confirm !== next
  const canSubmit = current.length === PIN_LENGTH && next && !nextProblem && confirm === next && !busy

  const changePin = async (e: FormEvent) => {
    e.preventDefault()
    if (!canSubmit) return
    setBusy(true)
    setError(null)
    try {
      await api('/auth/change-pin', 'POST', { currentPin: current, newPin: next })
      setCurrent('')
      setNext('')
      setConfirm('')
      notify('PIN changed. Other browsers were signed out.')
      loadInfo()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const saveAutoLock = async (m: number) => {
    const prev = autoLockMinutes
    setAutoLockMinutes(m)
    try {
      await api('/auth/settings', 'POST', { autoLockMinutes: m })
      notify(m ? `Garasi will lock after ${m} minutes of inactivity` : 'Auto-lock turned off')
    } catch (err) {
      setAutoLockMinutes(prev)
      notify((err as Error).message, true)
    }
  }

  const signOutOthers = async () => {
    try {
      const { signedOut } = await api<{ signedOut: number }>('/auth/sign-out-others', 'POST')
      notify(signedOut ? `Signed out ${signedOut} other ${signedOut === 1 ? 'session' : 'sessions'}` : 'No other sessions were open')
      loadInfo()
    } catch (err) {
      notify((err as Error).message, true)
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <p className="text-xs font-medium tracking-[0.12em] text-muted uppercase">Security</p>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">PIN & access</h1>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
            <ShieldCheck className="size-4 text-[#1f9d6b]" />
            PIN protection is on
            {info?.pinChangedAt && <> · last changed {formatDate(info.pinChangedAt.slice(0, 10))}</>}
          </p>
        </div>
        <button className="btn-primary" onClick={lock}>
          <Lock className="size-4" /> Lock now
        </button>
      </header>

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <Card icon={<KeyRound className="size-4" />} title="Change PIN" description="Enter your current PIN, then choose a new 6-digit PIN.">
            <form onSubmit={changePin} className="flex flex-col gap-3">
              <PinInput label="Current PIN" value={current} onChange={setCurrent} show={show} />
              <div className="grid gap-3 sm:grid-cols-2">
                <PinInput
                  label="New PIN"
                  value={next}
                  onChange={setNext}
                  show={show}
                  hint={
                    next ? (
                      nextProblem ? (
                        <span className="text-danger">{nextProblem}</span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[#1f9d6b]">
                          <Check className="size-3" /> Looks good
                        </span>
                      )
                    ) : (
                      <span className="text-muted">No repeated digits or simple sequences</span>
                    )
                  }
                />
                <PinInput
                  label="Confirm new PIN"
                  value={confirm}
                  onChange={setConfirm}
                  show={show}
                  hint={
                    mismatch ? (
                      <span className="text-danger">PINs don't match</span>
                    ) : confirm && confirm === next ? (
                      <span className="inline-flex items-center gap-1 text-[#1f9d6b]">
                        <Check className="size-3" /> Matches
                      </span>
                    ) : null
                  }
                />
              </div>
              {error && <p className="rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">{error}</p>}
              <div className="flex items-center justify-between gap-3 pt-1">
                <button type="button" className="btn-ghost gap-1.5 px-2 py-1.5 text-xs text-muted hover:text-ink" onClick={() => setShow((s) => !s)}>
                  {show ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />} {show ? 'Hide' : 'Show'} digits
                </button>
                <button className="btn-primary disabled:opacity-50" disabled={!canSubmit}>
                  {busy ? 'Saving…' : 'Change PIN'}
                </button>
              </div>
            </form>
          </Card>
        </div>

        <div className="flex flex-col gap-6 lg:col-span-2">
          <Card icon={<Timer className="size-4" />} title="Auto-lock" description="Lock Garasi automatically when you haven't used it for a while.">
            <div className="grid grid-cols-5 gap-1 rounded-xl bg-paper p-1">
              {AUTO_LOCK.map((o) => (
                <button
                  key={o.value}
                  onClick={() => o.value !== autoLockMinutes && saveAutoLock(o.value)}
                  className={`rounded-lg px-1 py-2 text-xs whitespace-nowrap transition ${
                    autoLockMinutes === o.value ? 'bg-white font-semibold shadow-sm' : 'text-muted hover:text-ink'
                  }`}
                  aria-pressed={autoLockMinutes === o.value}
                >
                  {o.label}
                </button>
              ))}
            </div>
            <p className="mt-3 text-xs text-muted">Closing the browser tab or restarting Garasi always locks it.</p>
          </Card>

          <Card icon={<MonitorSmartphone className="size-4" />} title="Sessions" description="Browsers and tabs currently unlocked.">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="font-mono text-2xl font-semibold">{info?.activeSessions ?? '–'}</div>
                <div className="text-xs text-muted">active, including this one</div>
              </div>
              <button className="btn-secondary disabled:opacity-50" onClick={signOutOthers} disabled={(info?.activeSessions ?? 0) <= 1}>
                <LogOut className="size-4" /> Sign out others
              </button>
            </div>
          </Card>
        </div>
      </div>

      <section className="flex gap-4 rounded-2xl border border-dashed border-line px-6 py-5">
        <TriangleAlert className="mt-0.5 size-5 shrink-0 text-accent" />
        <div className="text-sm">
          <h2 className="font-semibold">Forgot your PIN?</h2>
          <p className="mt-1 text-muted">
            Close the Garasi window, then double-click <span className="font-mono text-ink">Reset PIN.bat</span> in the Garasi folder and type YES.
            Your vehicles and expenses are kept. The next start will ask you to create a new PIN.
          </p>
        </div>
      </section>
    </div>
  )
}
