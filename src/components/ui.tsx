import { useEffect, useId, useRef, type CSSProperties, type ReactNode } from 'react'
import { X, Car, Bike } from 'lucide-react'
import { categoryColor, type VehicleType } from '../data'
import { useT } from '../i18n'

/** License plate badge: a physical object, so it keeps its white/black look in both themes. */
export function Plate({ plate, size = 'md' }: { plate: string; size?: 'sm' | 'md' | 'lg' }) {
  const s =
    size === 'lg'
      ? 'text-[15px] px-2.5 py-0.5 tracking-[0.12em] border-2'
      : size === 'sm'
        ? 'text-[10px] px-1.5 py-px tracking-[0.08em] border-[1.5px]'
        : 'text-[11.5px] px-2 py-0.5 tracking-[0.1em] border-2'
  return (
    <span
      className={`plate inline-flex items-center rounded-[4px] border-[#0f1211] bg-white font-mono font-semibold whitespace-nowrap text-[#0f1211] ${s}`}
    >
      {plate}
    </span>
  )
}

export function VehicleIcon({ type, className = 'size-4' }: { type: VehicleType; className?: string }) {
  return type === 'motorcycle' ? <Bike className={className} aria-hidden="true" /> : <Car className={className} aria-hidden="true" />
}

export const catStyle = (category: string) => ({ '--c': categoryColor(category) }) as CSSProperties

export function CategoryDot({ category }: { category: string }) {
  return <span className="inline-block size-2 shrink-0 rounded-full" style={{ background: categoryColor(category) }} aria-hidden="true" />
}

export function CategoryBar({ categories, total, height = 'h-2' }: { categories: [string, number][]; total: number; height?: string }) {
  const { cat } = useT()
  return (
    <div className={`flex w-full gap-0.5 overflow-hidden rounded-[3px] bg-surface-3 ${height}`}>
      {categories.map(([c, v]) => (
        <div key={c} title={cat(c)} style={{ width: `${(v / (total || 1)) * 100}%`, background: categoryColor(c) }} />
      ))}
    </div>
  )
}

export function Modal({
  title,
  onClose,
  children,
  role = 'dialog',
  describedBy,
}: {
  title: string
  onClose: () => void
  children: ReactNode
  role?: 'dialog' | 'alertdialog'
  describedBy?: string
}) {
  const titleId = useId()
  const sheet = useRef<HTMLDivElement>(null)
  const close = useRef(onClose)
  close.current = onClose
  const { t } = useT()

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    const el = sheet.current
    // Focus the first field unless a child already took focus (autoFocus).
    if (el && !el.contains(document.activeElement)) el.querySelector<HTMLElement>('input, select, textarea, button')?.focus()
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close.current()
      // Keep keyboard focus inside the dialog.
      if (e.key === 'Tab' && el) {
        const items = [...el.querySelectorAll<HTMLElement>('button, input, select, textarea, a[href]')].filter((n) => !n.hasAttribute('disabled'))
        if (!items.length) return
        const first = items[0]
        const last = items[items.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
      if (opener && document.body.contains(opener)) opener.focus()
    }
  }, [])

  return (
    <div className="scrim" onMouseDown={onClose}>
      <div ref={sheet} className="sheet" onMouseDown={(e) => e.stopPropagation()} role={role} aria-modal="true" aria-labelledby={titleId} aria-describedby={describedBy}>
        <div className="sheet-head">
          <h2 id={titleId}>{title}</h2>
          <button type="button" onClick={onClose} className="iconbtn sm -mr-1.5 border-transparent bg-transparent" aria-label={t('common.close')}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function Field({ label, children, className = '' }: { label: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={`flex min-w-0 flex-col ${className}`}>
      <span className="field-label">{label}</span>
      {children}
    </label>
  )
}

export function Stat({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="stat">
      <div className="eyebrow">{label}</div>
      <div className="v">{value}</div>
      {sub && <div className="note">{sub}</div>}
    </div>
  )
}

/** `solo`: the actions are one button, shown on phones as a round icon next to the title (put its label in .btn-l). */
export function PageHead({ sub, title, actions, solo }: { sub?: ReactNode; title: ReactNode; actions?: ReactNode; solo?: boolean }) {
  return (
    <header className={solo ? 'pagehead solo' : 'pagehead'}>
      <div className="min-w-0">
        {sub && <p className="sub eyebrow">{sub}</p>}
        {typeof title === 'string' ? <h1>{title}</h1> : title}
      </div>
      {actions && <div className="head-actions">{actions}</div>}
    </header>
  )
}
