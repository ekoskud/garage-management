import { useState } from 'react'
import { useT } from '../i18n'
import { useMoney } from '../privacy'
import { usePhone } from '../phone'

export function MonthlyChart({ data }: { data: { key: string; total: number }[] }) {
  const [hover, setHover] = useState<number | null>(null)
  const { t, locale } = useT()
  const phone = usePhone()
  const { formatIDR, formatCompact } = useMoney()
  if (!data.length) return <div className="py-10 text-center text-sm text-muted">{t('empty.expenses')}</div>
  const max = Math.max(...data.map((d) => d.total), 1)
  const label = (k: string) => {
    const [y, m] = k.split('-').map(Number)
    return new Date(y, m - 1).toLocaleDateString(locale, { month: 'short' })
  }
  const active = hover != null ? data[hover] : null
  return (
    <div>
      <div className="mb-3 h-5 truncate text-[12.5px] text-muted" aria-live="polite">
        {active ? (
          <>
            <span className="font-medium text-ink">
              {new Date(active.key + '-01T00:00:00').toLocaleDateString(locale, { month: 'long', year: 'numeric' })}
            </span>{' '}
            · {formatIDR(active.total)}
          </>
        ) : (
          t(phone ? 'chart.tap' : 'chart.hover')
        )}
      </div>
      <div className="flex h-44 items-end gap-[3px]" onMouseLeave={() => setHover(null)}>
        {data.map((d, i) => (
          <div key={d.key} className="relative flex h-full min-w-0 flex-1 flex-col justify-end" onMouseEnter={() => setHover(i)} onClick={() => setHover(i)}>
            {d.total > 0 && d.total === max && (
              <span className="absolute -top-0.5 left-1/2 -translate-x-1/2 font-mono text-[10px] whitespace-nowrap text-muted">{formatCompact(d.total)}</span>
            )}
            <div
              className={`w-full rounded-t-[3px] transition-colors ${hover === i ? 'bg-accent' : d.total ? 'bg-ink' : 'bg-line'}`}
              style={{ height: d.total ? `${Math.max((d.total / max) * 88, 2)}%` : '2px' }}
            />
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-[3px]">
        {data.map((d) => {
          const m = d.key.slice(5)
          return (
            <div key={d.key} className="min-w-0 flex-1 text-center font-mono text-[9.5px] text-muted">
              {m === '01' ? <span className="font-semibold text-ink">{d.key.slice(2, 4)}'</span> : data.length <= 14 || +m % 3 === 1 ? label(d.key)[0] : ''}
            </div>
          )
        })}
      </div>
    </div>
  )
}
