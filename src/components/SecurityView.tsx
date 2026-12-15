import { useEffect, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react'
import { ArrowDownToLine, ArrowUpFromLine, Check, Eye, EyeOff, FileText, Loader2, Lock, LogOut } from 'lucide-react'
import { api, pinProblem, readBackup, PIN_LENGTH, type BackupFile } from '../api'
import { useAuth } from '../auth/context'
import { formatDate, type GarageData } from '../data'
import { useDataActions } from './Sidebar'
import { PageHead } from './ui'
import { useT, type Key, type Lang } from '../i18n'
import { THEMES, setTheme, useTheme, type Theme } from '../theme'
import { setHidden, useHidden } from '../privacy'
import { useHubUrl } from '../hub'
import { HubIcon } from './chrome'
import { Segmented, SettingsConfirm, SettingsRow, SettingsSection, SettingsStack, Switch } from './settings'

const LANGS: { value: Lang; label: string; lang?: string }[] = [
  { value: 'en', label: 'English' },
  { value: 'id', label: 'Bahasa Indonesia', lang: 'id' },
]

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

function PinInput({
  label,
  value,
  onChange,
  show,
  hint,
  autoFocus,
  className = '',
}: {
  label: string
  value: string
  onChange: (v: string) => void
  show: boolean
  hint?: ReactNode
  autoFocus?: boolean
  className?: string
}) {
  return (
    <label className={`flex min-w-0 flex-col ${className}`}>
      <span className="field-label">{label}</span>
      <input
        className="input pin"
        type={show ? 'text' : 'password'}
        inputMode="numeric"
        autoComplete="off"
        maxLength={PIN_LENGTH}
        placeholder="••••••"
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, ''))}
        autoFocus={autoFocus}
        required
      />
      {hint !== undefined && <span className="mt-1.5 min-h-4 text-xs">{hint}</span>}
    </label>
  )
}

/** "Data & backup" row: download everything as JSON, or replace everything from such a file after confirming. */
function BackupRow({
  data,
  notify,
  onRestore,
  backup,
  backingUp,
}: {
  data: GarageData
  notify: (text: string, error?: boolean) => void
  onRestore: (file: BackupFile) => Promise<void>
  backup: () => void
  backingUp: boolean
}) {
  const { t, rich } = useT()
  const [pending, setPending] = useState<{ key: number; name: string; file: BackupFile } | null>(null)
  const [restoring, setRestoring] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const restoreBtn = useRef<HTMLButtonElement>(null)
  const busy = backingUp || restoring

  const pick = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    e.target.value = '' // so picking the same file again fires another change event
    if (!f) return
    try {
      setPending({ key: Date.now(), name: f.name, file: await readBackup(f) })
    } catch (err) {
      notify((err as Error).message, true)
    }
  }

  const restore = async () => {
    if (!pending) return
    setRestoring(true)
    let focusId = 'restore-btn'
    try {
      await onRestore(pending.file)
      setPending(null)
      notify(t('settings.restored'))
    } catch (err) {
      // Keep the strip so the user can retry or cancel.
      focusId = 'import-confirm'
      notify((err as Error).message, true)
    } finally {
      setRestoring(false)
      // The buttons were disabled, which drops focus; wait until they are enabled again.
      requestAnimationFrame(() => document.getElementById(focusId)?.focus())
    }
  }

  const count = (d: GarageData) => (
    <strong>
      {t('settings.backupCount', {
        vehicles: t('count.vehicles', { count: d.vehicles.length }),
        entries: t('count.entries', { count: d.expenses.length }),
      })}
    </strong>
  )
  const exported = pending?.file.exported
  const saved = typeof exported === 'string' && !Number.isNaN(Date.parse(exported)) ? new Date(exported).toISOString().slice(0, 10) : null

  return (
    <SettingsRow
      label={t('settings.fullBackup')}
      desc={t('settings.fullBackupDesc')}
      layout="block"
      control={
        <div className="set-actions">
          <button type="button" id="backup-download" className="btn ghost" onClick={backup} disabled={busy}>
            {backingUp ? <Loader2 className="animate-spin" /> : <ArrowDownToLine />} {t('settings.backupBtn')}
          </button>
          <button type="button" id="restore-btn" ref={restoreBtn} className="btn ghost" onClick={() => input.current?.click()} disabled={busy}>
            {restoring ? <Loader2 className="animate-spin" /> : <ArrowUpFromLine />} {t('settings.restoreBtn')}
          </button>
          <input ref={input} id="restore-file" type="file" accept="application/json,.json" hidden onChange={pick} />
        </div>
      }
    >
      {pending && (
        <SettingsConfirm
          key={pending.key} // a newly picked file moves focus to the confirm button again
          message={rich('settings.restoreConfirm', {
            cur: count(data),
            inc: count(pending.file.data),
            file: pending.name,
            saved: saved ? t('settings.restoreSaved', { date: formatDate(saved) }) : '',
          })}
          confirmLabel={t('settings.replaceAll')}
          confirmId="import-confirm"
          onConfirm={restore}
          onCancel={() => setPending(null)}
          busy={busy}
          trigger={restoreBtn}
        />
      )}
    </SettingsRow>
  )
}

export function SecurityView({
  data,
  notify,
  onRestore,
}: {
  data: GarageData
  notify: (text: string, error?: boolean) => void
  onRestore: (file: BackupFile) => Promise<void>
}) {
  const { backup, backingUp, exportPdf, exporting } = useDataActions(notify)
  const { lock, autoLockMinutes, setAutoLockMinutes } = useAuth()
  const theme = useTheme()
  const hidden = useHidden()
  const hubUrl = useHubUrl()
  const [info, setInfo] = useState<Info | null>(null)
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { t, rich, lang, setLang } = useT()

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

  const others = info ? Math.max(0, info.activeSessions - 1) : null

  return (
    <>
      <PageHead sub={t('settings.sub')} title={t('nav.settings')} />

      <SettingsStack>
        <SettingsSection id="appearance" title={t('settings.appearance')} desc={t('settings.appearanceDesc')}>
          <SettingsRow
            label={t('settings.theme')}
            labelId="set-theme-l"
            control={
              <Segmented<Theme>
                labelledBy="set-theme-l"
                options={THEMES.map((v) => ({ value: v, label: t(`theme.${v}`) }))}
                value={theme}
                onChange={setTheme}
              />
            }
          />
          <SettingsRow
            label={t('lang.label')}
            labelId="set-lang-l"
            control={<Segmented<Lang> labelledBy="set-lang-l" options={LANGS} value={lang} onChange={setLang} />}
          />
          <SettingsRow
            label={t('privacy.hide')}
            labelId="set-hide-l"
            desc={t('settings.hideDesc')}
            layout="inline"
            control={<Switch labelledBy="set-hide-l" checked={hidden} onChange={setHidden} />}
          />
        </SettingsSection>

        <SettingsSection id="security" title={t('settings.security')} desc={t('settings.securityDesc')}>
          <SettingsRow
            layout="block"
            label={t('settings.changePin')}
            desc={
              <>
                {t('settings.changePinDesc')}
                {info?.pinChangedAt && (
                  <span className="block first-letter:uppercase">{t('settings.changed', { date: formatDate(info.pinChangedAt.slice(0, 10)) })}</span>
                )}
              </>
            }
            control={
              <form onSubmit={changePin} className="set-form" noValidate>
                <PinInput className="set-form-full" label={t('settings.currentPin')} value={current} onChange={setCurrent} show={show} />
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
                <p className="set-error" role="alert">
                  {error}
                </p>
                <div className="set-form-actions">
                  <button type="button" className="btn quiet sm mr-auto" onClick={() => setShow((s) => !s)} aria-pressed={show}>
                    {show ? <EyeOff /> : <Eye />} {show ? t('settings.hideDigits') : t('settings.showDigits')}
                  </button>
                  <button type="submit" className="btn primary" disabled={!canSubmit}>
                    {busy ? t('common.saving') : t('settings.changePin')}
                  </button>
                </div>
              </form>
            }
          />
          <SettingsRow
            label={t('settings.autoLock')}
            labelId="set-autolock-l"
            desc={
              <>
                {t('settings.autoLockDesc')}
                <span className="block">{t('settings.autoLockNote')}</span>
              </>
            }
            control={
              <Segmented<number>
                labelledBy="set-autolock-l"
                options={AUTO_LOCK.map((o) => ({ value: o.value, label: t(o.label, { count: o.value }) }))}
                value={autoLockMinutes}
                onChange={saveAutoLock}
              />
            }
          />
          <SettingsRow
            label={t('settings.devices')}
            desc={others == null ? '–' : others ? t('settings.devicesCount', { count: others }) : t('settings.devicesNone')}
            control={
              <button type="button" className="btn ghost" onClick={signOutOthers} disabled={!others}>
                <LogOut /> {t('settings.signOutOthers')}
              </button>
            }
          />
          <SettingsRow
            label={t('settings.lockNow')}
            desc={t('settings.lockNowDesc')}
            control={
              <button type="button" className="btn ghost" onClick={lock}>
                <Lock /> {t('settings.lockNow')}
              </button>
            }
          />
          <SettingsRow
            label={t('settings.forgot')}
            desc={rich('settings.forgotText', { file: <span className="font-mono text-ink">Reset PIN.bat</span> })}
          />
        </SettingsSection>

        <SettingsSection id="data" title={t('settings.data')} desc={t('settings.dataDesc')}>
          <BackupRow data={data} notify={notify} onRestore={onRestore} backup={backup} backingUp={backingUp} />
          <SettingsRow
            label={t('settings.pdfReport')}
            desc={t('settings.pdfReportDesc')}
            control={
              <button type="button" className="btn ghost" onClick={() => exportPdf(data)} disabled={exporting} title={t('settings.exportTitle')}>
                {exporting ? <Loader2 className="animate-spin" /> : <FileText />} {t('settings.exportPdf')}
              </button>
            }
          />
        </SettingsSection>

        <SettingsSection id="about" title={t('settings.about')}>
          <SettingsRow
            label={t('settings.appName')}
            desc={t('settings.aboutDesc')}
            control={
              hubUrl ? (
                <a className="btn ghost" href={hubUrl}>
                  <HubIcon /> {t('hub.label')}
                </a>
              ) : undefined
            }
          />
        </SettingsSection>
      </SettingsStack>
    </>
  )
}
