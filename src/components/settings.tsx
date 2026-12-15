// Ledger Suite Settings building blocks. Class names match the vanilla apps' markup, so the shared
// `.settings`-scoped CSS in index.css renders them the same way in every app.
import type { ReactNode, RefObject } from 'react'
import { InlineConfirm } from './confirm'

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

/** Inline confirmation strip for a destructive action in Settings (styled by the shared .set-confirm CSS). */
export function SettingsConfirm(props: {
  message: ReactNode
  confirmLabel: string
  onConfirm: () => void
  onCancel: () => void
  busy?: boolean
  confirmId?: string
  trigger?: RefObject<HTMLElement | null>
}) {
  return <InlineConfirm {...props} className="set-confirm" />
}

/** On/off switch; put it in a SettingsRow with layout="inline". */
export function Switch({ labelledBy, checked, onChange }: { labelledBy: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" className="switch" role="switch" aria-checked={checked} aria-labelledby={labelledBy} onClick={() => onChange(!checked)}>
      <span className="knob" />
    </button>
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
