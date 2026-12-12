import { useEffect } from 'react'
import { Delete, ArrowRight } from 'lucide-react'
import { PIN_LENGTH } from '../api'

/**
 * 6-digit numeric keypad with PIN dots. Submits automatically on the 6th digit.
 * Also accepts the keyboard (digits, Backspace, Escape, Enter).
 */
export function PinPad({
  value,
  onChange,
  onSubmit,
  disabled = false,
  error = false,
}: {
  value: string
  onChange: (v: string) => void
  onSubmit: (pin: string) => void
  disabled?: boolean
  error?: boolean
}) {
  const add = (d: string) => {
    if (disabled || value.length >= PIN_LENGTH) return
    const next = value + d
    onChange(next)
    if (next.length === PIN_LENGTH) onSubmit(next)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (disabled || e.metaKey || e.ctrlKey || e.altKey) return
      if (/^\d$/.test(e.key)) {
        e.preventDefault()
        add(e.key)
      } else if (e.key === 'Backspace') {
        e.preventDefault()
        onChange(value.slice(0, -1))
      } else if (e.key === 'Escape') {
        onChange('')
      } else if (e.key === 'Enter' && value.length === PIN_LENGTH) {
        e.preventDefault()
        onSubmit(value)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const key =
    'grid h-14 place-items-center rounded-2xl text-xl font-medium text-paper transition select-none hover:bg-white/10 active:scale-95 active:bg-white/15 disabled:pointer-events-none disabled:opacity-30'

  return (
    <div className="flex flex-col items-center gap-8">
      <div
        className={`flex h-4 items-center gap-3 ${error ? 'animate-[shake_0.35s]' : ''}`}
        aria-live="polite"
        aria-label={`${value.length} of ${PIN_LENGTH} digits entered`}
      >
        {Array.from({ length: PIN_LENGTH }, (_, i) => (
          <span
            key={i}
            className={`size-3.5 rounded-full border-2 transition ${
              error ? 'border-danger bg-danger' : i < value.length ? 'border-accent bg-accent' : 'border-paper/30'
            }`}
          />
        ))}
      </div>
      <div className="grid w-64 grid-cols-3 gap-2">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
          <button key={d} type="button" className={key} onClick={() => add(d)} disabled={disabled}>
            {d}
          </button>
        ))}
        <button type="button" className={key} onClick={() => onChange(value.slice(0, -1))} disabled={disabled || !value} aria-label="Delete digit">
          <Delete className="size-5" />
        </button>
        <button type="button" className={key} onClick={() => add('0')} disabled={disabled}>
          0
        </button>
        <button
          type="button"
          className={`${key} bg-accent !text-ink hover:bg-accent/90`}
          onClick={() => onSubmit(value)}
          disabled={disabled || value.length < PIN_LENGTH}
          aria-label="Continue"
        >
          <ArrowRight className="size-5" />
        </button>
      </div>
    </div>
  )
}
