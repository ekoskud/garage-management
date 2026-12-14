// Ledger Suite Settings building blocks. Class names match the vanilla apps' markup, so the shared
// `.settings`-scoped CSS in index.css renders them the same way in every app.
import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from 'react'
import { TriangleAlert } from 'lucide-react'
import { useT } from '../i18n'

export function SettingsStack({ children }: { children: ReactNode }) {
  return <div className="settings">{children}</div>
}

export function SettingsSection({
  id,
  title,
  desc,
  danger,
  children,
}: {
  id: string
  title: string
  desc?: ReactNode
  danger?: boolean
  children: ReactNode
}) {
  const sid = `set-${id}`
  return (
    <section className={danger ? 'set-section set-danger' : 'set-section'} id={sid} aria-labelledby={`${sid}-h`}>
      <div className="set-head">
        <h2 id={`${sid}-h`}>{title}</h2>
        {desc && <p>{desc}</p>}
      </div>
      {children}
    </section>
  )
}

export function SettingsRow({
  label,
  desc,
  htmlFor,
  labelId,
  control,
  layout = 'row',
  children,
}: {
  label?: ReactNode
  desc?: ReactNode
  htmlFor?: string
  labelId?: string
  /** Goes in .set-row-ctrl (controls only, no prose). */
  control?: ReactNode
  /** 'block' puts the control under the text (forms, lists); 'inline' never stacks (switches). */
  layout?: 'row' | 'block' | 'inline'
  /** Rendered after the control, e.g. a <SettingsConfirm>. */
  children?: ReactNode
}) {
  const cls = layout === 'block' ? 'set-row is-block' : layout === 'inline' ? 'set-row is-inline' : 'set-row'
  return (
    <div className={cls}>
      {label != null && (
        <div className="set-row-text">
          {htmlFor ? (
            <label className="set-label" htmlFor={htmlFor} id={labelId}>
              {label}
            </label>
          ) : (
            <span className="set-label" id={labelId}>
              {label}
            </span>
          )}
          {desc != null && <span className="set-desc">{desc}</span>}
        </div>
      )}
      {control != null && <div className="set-row-ctrl">{control}</div>}
      {children}
    </div>
  )
}

/**
 * Inline confirmation strip for a destructive action (the Settings standard; never window.confirm).
 * Focus moves to the confirm button; Cancel and Escape call onCancel and return focus to the trigger.
 */
export function SettingsConfirm({
  message,
  confirmLabel,
  onConfirm,
  onCancel,
  busy,
}: {
  message: ReactNode
  confirmLabel: string
  onConfirm: () => void
  onCancel: () => void
  busy?: boolean
}) {
  const { t } = useT()
  const msgId = useId()
  const confirmBtn = useRef<HTMLButtonElement>(null)
  const opener = useRef<HTMLElement | null>(null)

  useEffect(() => {
    opener.current = document.activeElement as HTMLElement | null
    confirmBtn.current?.focus()
  }, [])

  const cancel = () => {
    const el = opener.current
    onCancel()
    requestAnimationFrame(() => el?.isConnected && el.focus())
  }
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation()
      cancel()
    }
  }

  return (
    <div className="set-confirm" role="alertdialog" aria-labelledby={msgId} onKeyDown={onKey}>
      <TriangleAlert aria-hidden="true" />
      <p id={msgId}>{message}</p>
      <div className="set-confirm-actions">
        <button ref={confirmBtn} type="button" className="btn danger sm" onClick={onConfirm} disabled={busy}>
          {confirmLabel}
        </button>
        <button type="button" className="btn ghost sm" onClick={cancel}>
          {t('common.cancel')}
        </button>
      </div>
    </div>
  )
}

/** Segmented control: a labelled group of toggle buttons (aria-pressed), exactly one selected. */
export function Segmented<T extends string | number>({
  labelledBy,
  options,
  value,
  onChange,
}: {
  labelledBy: string
  options: { value: T; label: string; lang?: string }[]
  value: T
  onChange: (v: T) => void
}) {
  return (
    <div className="seg" role="group" aria-labelledby={labelledBy}>
      {options.map((o) => (
        <button
          type="button"
          key={String(o.value)}
          lang={o.lang}
          aria-pressed={o.value === value}
          onClick={() => o.value !== value && onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
