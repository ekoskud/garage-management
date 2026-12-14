import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Check, Eye, EyeOff, FileText, HardDriveDownload, Loader2, Lock, LogOut } from 'lucide-react'
import { api, pinProblem, PIN_LENGTH } from '../api'
import { useAuth } from '../auth/context'
import { formatDate, type GarageData } from '../data'
import { useDataActions } from './Sidebar'
import { PageHead, plural } from './ui'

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

function Card({ title, description, children, className = '' }: { title: string; description: string; children: ReactNode; className?: string }) {
  return (
    <section className={`panel padded flex flex-col ${className}`}>
      <div className="mb-[18px] flex flex-col gap-1">
        <h2 className="text-base! tracking-[-0.02em]!">{title}</h2>
        <p className="hint">{description}</p>
      </div>
      {children}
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
    <label className="flex min-w-0 flex-col">
      <span className="field-label">{label}</span>
      <input
        className="input pin"
        type={show ? 'text' : 'password'}
        inputMode="numeric"
        autoComplete="off"
        maxLength={PIN_LENGTH}
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, ''))}
        autoFocus={autoFocus}
        required
      />
      <span className="mt-1.5 min-h-4 text-xs">{hint}</span>
    </label>
  )
}

export function SecurityView({ data, notify }: { data: GarageData; notify: (text: string, error?: boolean) => void }) {
  const { backup, backingUp, exportPdf, exporting } = useDataActions(notify)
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
    <>
      <PageHead
        sub={
          <>
            PIN protection on{info?.pinChangedAt && <> · changed {formatDate(info.pinChangedAt.slice(0, 10))}</>}
          </>
        }
        title="Settings"
        actions={
          <button type="button" className="btn primary" onClick={lock}>
            <Lock /> Lock now
          </button>
        }
      />

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Card title="Change PIN" description="Enter your current PIN, then choose a new 6-digit PIN." className="lg:row-span-2">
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
                      <span className="text-bad">{nextProblem}</span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-good">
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
                    <span className="text-bad">PINs don't match</span>
                  ) : confirm && confirm === next ? (
                    <span className="inline-flex items-center gap-1 text-good">
                      <Check className="size-3" /> Matches
                    </span>
                  ) : null
                }
              />
            </div>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <div className="form-actions justify-between">
              <button type="button" className="btn quiet sm" onClick={() => setShow((s) => !s)} aria-pressed={show}>
                {show ? <EyeOff /> : <Eye />} {show ? 'Hide' : 'Show'} digits
              </button>
              <button className="btn primary" disabled={!canSubmit}>
                {busy ? 'Saving…' : 'Change PIN'}
              </button>
            </div>
          </form>
        </Card>

        <Card title="Auto-lock" description="Lock Garasi automatically when you haven't used it for a while.">
          <div className="seg flex w-full flex-wrap" role="group" aria-label="Auto-lock after">
            {AUTO_LOCK.map((o) => (
              <button
                type="button"
                key={o.value}
                onClick={() => o.value !== autoLockMinutes && saveAutoLock(o.value)}
                aria-pressed={autoLockMinutes === o.value}
                className="px-2!"
              >
                {o.label}
              </button>
            ))}
          </div>
          <p className="mt-3 text-xs text-muted">Closing the browser tab or restarting Garasi always locks it.</p>
        </Card>

        <Card title="Sessions" description="Browsers and tabs currently unlocked.">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-2xl font-medium tracking-[-0.03em]">{info?.activeSessions ?? '–'}</div>
              <div className="text-xs text-muted">active, including this one</div>
            </div>
            <button type="button" className="btn ghost" onClick={signOutOthers} disabled={(info?.activeSessions ?? 0) <= 1}>
              <LogOut /> Sign out others
            </button>
          </div>
        </Card>

        <Card title="Backup & export" description="Download the database file, or a PDF report of all vehicles and expenses.">
          <div className="mb-4 flex items-center gap-2 text-[12.5px] text-muted">
            <span className="size-1.5 rounded-full bg-good" aria-hidden="true" />
            Saved to local SQLite database · {plural(data.vehicles.length, 'vehicle')}, {plural(data.expenses.length, 'entry', 'entries')}
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn ghost" onClick={backup} disabled={backingUp} title="Download a copy of the database file">
              {backingUp ? <Loader2 className="animate-spin" /> : <HardDriveDownload />} Backup .db
            </button>
            <button type="button" className="btn ghost" onClick={() => exportPdf(data)} disabled={exporting} title="Download a PDF report of all vehicles and expenses">
              {exporting ? <Loader2 className="animate-spin" /> : <FileText />} Export PDF
            </button>
          </div>
        </Card>

        <section className="panel padded flex flex-col gap-1 border-dashed shadow-none lg:col-span-2">
          <h2>Forgot your PIN?</h2>
          <p className="hint">
            Close the Garasi window, then double-click <span className="font-mono text-ink">Reset PIN.bat</span> in the Garasi folder and type YES.
            Your vehicles and expenses are kept. The next start will ask you to create a new PIN.
          </p>
        </section>
      </div>
    </>
  )
}
