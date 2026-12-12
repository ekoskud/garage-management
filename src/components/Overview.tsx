import { ArrowUpRight } from 'lucide-react'
import { categoryColor, formatCompact, formatDate, formatIDR, formatKm, type GarageData } from '../data'
import { monthly, summarize } from '../store'
import { MonthlyChart } from './MonthlyChart'
import { CategoryBar, CategoryDot, Plate, Stat, VehicleIcon } from './ui'

export function Overview({
  data,
  onOpen,
  onEditExpense,
  onViewAll,
}: {
  data: GarageData
  onOpen: (id: string) => void
  onEditExpense: (id: string) => void
  onViewAll: () => void
}) {
  const all = summarize(data.expenses)
  const months = monthly(data.expenses)
  const thisYear = String(new Date().getFullYear())
  const yearTotal = data.expenses.filter((e) => e.date.startsWith(thisYear)).reduce((s, e) => s + e.amount, 0)
  const recent = [...data.expenses].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 7)
  const vMap = Object.fromEntries(data.vehicles.map((v) => [v.id, v]))
  const ranked = data.vehicles
    .map((v) => ({ v, s: summarize(data.expenses.filter((e) => e.vehicleId === v.id)) }))
    .sort((a, b) => b.s.total - a.s.total)

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-1">
        <p className="text-xs font-medium tracking-[0.12em] text-muted uppercase">Garage overview</p>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          {data.vehicles.length} vehicles
        </h1>
      </header>

      <section className="grid grid-cols-2 gap-6 rounded-2xl border border-line bg-white p-6 lg:grid-cols-4">
        <Stat label="Total spend" value={formatCompact(all.total)} sub={formatIDR(all.total)} />
        <Stat label="Entries" value={all.count} sub={`across ${data.vehicles.length} vehicles`} />
        <Stat label={`Spent in ${thisYear}`} value={formatCompact(yearTotal)} sub={formatIDR(yearTotal)} />
        <Stat label="Avg. per entry" value={formatCompact(all.count ? all.total / all.count : 0)} sub="mean transaction" />
      </section>

      <section className="grid gap-6 lg:grid-cols-5">
        <div className="rounded-2xl border border-line bg-white p-6 lg:col-span-3">
          <h2 className="mb-4 text-sm font-semibold">Monthly spend</h2>
          <MonthlyChart data={months} />
        </div>
        <div className="rounded-2xl border border-line bg-white p-6 lg:col-span-2">
          <h2 className="mb-4 text-sm font-semibold">By category</h2>
          <CategoryBar categories={all.categories} total={all.total} height="h-3" />
          <ul className="mt-5 flex flex-col gap-3">
            {all.categories.map(([c, v]) => (
              <li key={c} className="flex items-center gap-3 text-sm">
                <CategoryDot category={c} />
                <span className="flex-1">{c}</span>
                <span className="font-mono text-xs text-muted">{((v / all.total) * 100).toFixed(1)}%</span>
                <span className="w-28 text-right font-mono">{formatIDR(v)}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-sm font-semibold">Vehicles</h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {ranked.map(({ v, s }) => (
            <button
              key={v.id}
              onClick={() => onOpen(v.id)}
              className="group flex flex-col gap-4 rounded-2xl border border-line bg-white p-5 text-left transition hover:-translate-y-0.5 hover:border-ink/30 hover:shadow-lg hover:shadow-ink/5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex flex-col gap-2">
                  <Plate plate={v.plate} />
                  <div>
                    <div className="font-semibold">{v.name}</div>
                    <div className="flex items-center gap-1.5 text-xs text-muted">
                      <VehicleIcon type={v.type} className="size-3.5" /> {v.year} · {v.powertrain}
                    </div>
                  </div>
                </div>
                <ArrowUpRight className="size-4 text-muted transition group-hover:text-ink" />
              </div>
              <div className="flex items-end justify-between">
                <div>
                  <div className="font-mono text-2xl font-semibold tracking-tight">{formatCompact(s.total)}</div>
                  <div className="text-xs text-muted">
                    {s.count} entries · {formatKm(s.odometer)}
                  </div>
                </div>
                <div className="text-right text-xs text-muted">
                  {all.total ? ((s.total / all.total) * 100).toFixed(0) : 0}%<br />of garage
                </div>
              </div>
              <CategoryBar categories={s.categories} total={s.total} />
            </button>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-line bg-white">
        <div className="flex items-center justify-between px-6 pt-5 pb-3">
          <h2 className="text-sm font-semibold">Recent activity</h2>
          <button onClick={onViewAll} className="inline-flex items-center gap-1 text-xs font-medium text-muted hover:text-ink">
            View all {data.expenses.length} <ArrowUpRight className="size-3.5" />
          </button>
        </div>
        <ul>
          {recent.map((e) => {
            const v = vMap[e.vehicleId]
            return (
              <li key={e.id}>
                <button onClick={() => onEditExpense(e.id)} className="flex w-full items-center gap-4 border-t border-line px-6 py-3 text-left hover:bg-paper">
                  <span className="w-24 shrink-0 font-mono text-xs text-muted">{formatDate(e.date)}</span>
                  <span className="flex min-w-0 flex-1 items-center gap-2 text-sm">
                    <span className="size-2 shrink-0 rounded-full" style={{ background: categoryColor(e.category) }} />
                    <span className="truncate">{e.description || e.category}</span>
                  </span>
                  {v && (
                    <span className="hidden sm:block">
                      <Plate plate={v.plate} size="sm" />
                    </span>
                  )}
                  <span className="w-28 text-right font-mono text-sm">{formatIDR(e.amount)}</span>
                </button>
              </li>
            )
          })}
        </ul>
      </section>
    </div>
  )
}
