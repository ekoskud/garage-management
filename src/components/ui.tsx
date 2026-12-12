import { useEffect, type ReactNode } from 'react'
import { X, Car, Bike } from 'lucide-react'
import { categoryColor, type VehicleType } from '../data'

export function Plate({ plate, size = 'md' }: { plate: string; size?: 'sm' | 'md' | 'lg' }) {
  const s =
    size === 'lg'
      ? 'text-lg px-3 py-1 tracking-[0.12em]'
      : size === 'sm'
        ? 'text-[10px] px-1.5 py-0.5 tracking-[0.08em]'
        : 'text-xs px-2 py-0.5 tracking-[0.1em]'
  return (
    <span
      className={`plate inline-flex items-center whitespace-nowrap rounded-[4px] border-2 border-ink bg-white font-mono font-semibold text-ink ${s}`}
    >
      {plate}
    </span>
  )
}

export function VehicleIcon({ type, className = 'size-4' }: { type: VehicleType; className?: string }) {
  return type === 'motorcycle' ? <Bike className={className} /> : <Car className={className} />
}

export function CategoryDot({ category }: { category: string }) {
  return <span className="inline-block size-2 shrink-0 rounded-full" style={{ background: categoryColor(category) }} />
}

export function CategoryBar({ categories, total, height = 'h-2' }: { categories: [string, number][]; total: number; height?: string }) {
  return (
    <div className={`flex w-full gap-0.5 overflow-hidden rounded-full bg-line ${height}`}>
      {categories.map(([c, v]) => (
        <div key={c} title={c} style={{ width: `${(v / (total || 1)) * 100}%`, background: categoryColor(c) }} />
      ))}
    </div>
  )
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [onClose])
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-0 backdrop-blur-[2px] sm:items-center sm:p-6" onMouseDown={onClose}>
      <div
        className="w-full max-w-lg rounded-t-2xl bg-paper shadow-2xl sm:rounded-2xl"
        onMouseDown={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <h2 className="text-base font-semibold">{title}</h2>
          <button onClick={onClose} className="btn-ghost -mr-2 p-1.5" aria-label="Close">
            <X className="size-4" />
          </button>
        </div>
        <div className="px-6 py-5">{children}</div>
      </div>
    </div>
  )
}

export function Field({ label, children, className = '' }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={`flex flex-col gap-1.5 ${className}`}>
      <span className="text-xs font-medium text-muted">{label}</span>
      {children}
    </label>
  )
}

export function Stat({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[11px] font-medium tracking-[0.08em] text-muted uppercase">{label}</span>
      <span className="font-mono text-xl font-semibold tracking-tight sm:text-2xl">{value}</span>
      {sub && <span className="text-xs text-muted">{sub}</span>}
    </div>
  )
}
