import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Check, Eye, EyeOff, FileText, HardDriveDownload, Loader2, Lock, LogOut } from 'lucide-react'
import { api, pinProblem, PIN_LENGTH } from '../api'
import { useAuth } from '../auth/context'
import { formatDate, type GarageData } from '../data'
import { useDataActions } from './Sidebar'
import { PageHead } from './ui'
import { useT, type Key } from '../i18n'

const AUTO_LOCK: { value: number; label: Key }[] = [
  { value: 5, label: 'settings.minutes' },
  { value: 15, label: 'settings.minutes' },
  { value: 30, label: 'settings.minutes' },
  { value: 60, label: 'settings.hour' },
  { value: 0, label: 'settings.never' },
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
  const { t, rich } = useT()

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
      notify(t('settings.pinChanged'))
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
      notify(m ? t('settings.autoLockOn', { count: m }) : t('settings.autoLockOff'))
    } catch (err) {
      setAutoLockMinutes(prev)
      notify((err as Error).message, true)
    }
  }

  const signOutOthers = async () => {
    try {
      const { signedOut } = await api<{ signedOut: number }>('/auth/sign-out-others', 'POST')
      notify(signedOut ? t('settings.signedOut', { count: signedOut }) : t('settings.noOthers'))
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
            {t('settings.pinOn')}
            {info?.pinChangedAt && <> · {t('settings.changed', { date: formatDate(info.pinChangedAt.slice(0, 10)) })}</>}
          </>
        }
        title={t('nav.settings')}
        actions={
          <button type="button" className="btn primary" onClick={lock}>
            <Lock /> {t('settings.lockNow')}
          </button>
        }
      />

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Card title={t('settings.changePin')} description={t('settings.changePinDesc')} className="lg:row-span-2">
          <form onSubmit={changePin} className="flex flex-col gap-3">
            <PinInput label={t('settings.currentPin')} value={current} onChange={setCurrent} show={show} />
            <div className="grid gap-3 sm:grid-cols-2">
              <PinInput
                label={t('settings.newPin')}
                value={next}
                onChange={setNext}
                show={show}
                hint={
                  next ? (
                    nextProblem ? (
                      <span className="text-bad">{t(nextProblem, { count: PIN_LENGTH })}</span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-good">
                        <Check className="size-3" /> {t('settings.looksGood')}
                      </span>
                    )
                  ) : (
                    <span className="text-muted">{t('settings.pinRules')}</span>
                  )
                }
              />
              <PinInput
                label={t('settings.confirmNewPin')}
                value={confirm}
                onChange={setConfirm}
                show={show}
                hint={
                  mismatch ? (
                    <span className="text-bad">{t('settings.pinMismatch')}</span>
                  ) : confirm && confirm === next ? (
                    <span className="inline-flex items-center gap-1 text-good">
                      <Check className="size-3" /> {t('settings.matches')}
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
                {show ? <EyeOff /> : <Eye />} {show ? t('settings.hideDigits') : t('settings.showDigits')}
              </button>
              <button className="btn primary" disabled={!canSubmit}>
                {busy ? t('common.saving') : t('settings.changePin')}
              </button>
            </div>
          </form>
        </Card>

        <Card title={t('settings.autoLock')} description={t('settings.autoLockDesc')}>
          <div className="seg flex w-full flex-wrap" role="group" aria-label={t('settings.autoLockAria')}>
            {AUTO_LOCK.map((o) => (
              <button
                type="button"
                key={o.value}
                onClick={() => o.value !== autoLockMinutes && saveAutoLock(o.value)}
                aria-pressed={autoLockMinutes === o.value}
                className="px-2!"
              >
                {t(o.label, { count: o.value })}
              </button>
            ))}
          </div>
          <p className="mt-3 text-xs text-muted">{t('settings.autoLockNote')}</p>
        </Card>

        <Card title={t('settings.sessions')} description={t('settings.sessionsDesc')}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-2xl font-medium tracking-[-0.03em]">{info?.activeSessions ?? '–'}</div>
              <div className="text-xs text-muted">{t('settings.activeNote')}</div>
            </div>
            <button type="button" className="btn ghost" onClick={signOutOthers} disabled={(info?.activeSessions ?? 0) <= 1}>
              <LogOut /> {t('settings.signOutOthers')}
            </button>
          </div>
        </Card>

        <Card title={t('settings.backup')} description={t('settings.backupDesc')}>
          <div className="mb-4 flex items-center gap-2 text-[12.5px] text-muted">
            <span className="size-1.5 rounded-full bg-good" aria-hidden="true" />
            {t('settings.savedTo', {
              vehicles: t('count.vehicles', { count: data.vehicles.length }),
              entries: t('count.entries', { count: data.expenses.length }),
            })}
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn ghost" onClick={backup} disabled={backingUp} title={t('settings.backupTitle')}>
              {backingUp ? <Loader2 className="animate-spin" /> : <HardDriveDownload />} {t('settings.backupBtn')}
            </button>
            <button type="button" className="btn ghost" onClick={() => exportPdf(data)} disabled={exporting} title={t('settings.exportTitle')}>
              {exporting ? <Loader2 className="animate-spin" /> : <FileText />} {t('settings.exportPdf')}
            </button>
          </div>
        </Card>

        <section className="panel padded flex flex-col gap-1 border-dashed shadow-none lg:col-span-2">
          <h2>{t('settings.forgot')}</h2>
          <p className="hint">
            {rich('settings.forgotText', { file: <span className="font-mono text-ink">Reset PIN.bat</span> })}
          </p>
        </section>
      </div>
    </>
  )
}
