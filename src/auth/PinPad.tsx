import { useEffect } from 'react'
import { Delete, ArrowRight } from 'lucide-react'
import { PIN_LENGTH } from '../api'
import { useT } from '../i18n'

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
  const { t } = useT()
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

  return (
    <div className="flex flex-col">
      <div
        className={`pin-dots ${error ? 'err animate-[shake_0.35s]' : ''}`}
        role="status"
        aria-live="polite"
        aria-label={t('pin.digitsEntered', { count: value.length, total: PIN_LENGTH })}
      >
        {Array.from({ length: PIN_LENGTH }, (_, i) => (
          <span key={i} className={i < value.length ? 'on' : ''} />
        ))}
      </div>
      <div className="keypad">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
          <button key={d} type="button" onClick={() => add(d)} disabled={disabled}>
            {d}
          </button>
        ))}
        <button type="button" className="quiet" onClick={() => onChange(value.slice(0, -1))} disabled={disabled || !value} aria-label={t('pin.deleteDigit')}>
          <Delete />
        </button>
        <button type="button" onClick={() => add('0')} disabled={disabled}>
          0
        </button>
        <button type="button" className="go" onClick={() => onSubmit(value)} disabled={disabled || value.length < PIN_LENGTH} aria-label={t('pin.continue')}>
          <ArrowRight />
        </button>
      </div>
    </div>
  )
}
