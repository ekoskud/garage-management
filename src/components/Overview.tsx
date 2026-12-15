import { ArrowUpRight, ChevronRight, Plus } from 'lucide-react'
import { categoryColor, formatDate, formatKm, type Expense, type GarageData, type Vehicle } from '../data'
import { monthly, summarize } from '../store'
import { MonthlyChart } from './MonthlyChart'
import { CategoryBar, CategoryDot, PageHead, Plate, VehicleIcon } from './ui'
import { useT } from '../i18n'
import { useMoney } from '../privacy'
import { usePhone } from '../phone'
import { RecentRows } from './ExpenseList'

function VehicleCard({ v, data, total, onOpen }: { v: Vehicle; data: GarageData; total: number; onOpen: (id: string) => void }) {
  const s = summarize(data.expenses.filter((e) => e.vehicleId === v.id))
  const { t, powertrain } = useT()
  const { formatIDR } = useMoney()
  return (
    <button
      type="button"
      onClick={() => onOpen(v.id)}
      className="panel group flex flex-col gap-4 p-5 text-left transition hover:-translate-y-0.5 hover:border-line-2"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-2.5">
          <Plate plate={v.plate} />
          <div className="min-w-0">
            <div className="truncate font-semibold tracking-[-0.01em]">{v.name}</div>
            <div className="mt-0.5 flex items-center gap-1.5 text-[12.5px] text-muted">
              <VehicleIcon type={v.type} className="size-3.5" /> {v.year} · {powertrain(v.powertrain)}
            </div>
          </div>
        </div>
        <ArrowUpRight className="size-4 shrink-0 text-muted transition group-hover:text-ink" aria-hidden="true" />
      </div>
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <div className="text-2xl font-medium tracking-[-0.03em]">{formatIDR(s.total)}</div>
          <div className="text-xs text-muted">
            {t('count.entries', { count: s.count })} · {formatKm(s.odometer)}
          </div>
        </div>
        <div className="shrink-0 text-right text-xs text-muted">
          <span className="font-mono text-[11px] text-ink-2">{total ? ((s.total / total) * 100).toFixed(0) : 0}%</span>
          <br />
          {t('overview.ofGarage')}
        </div>
      </div>
      <CategoryBar categories={s.categories} total={s.total} height="h-1.5" />
    </button>
  )
}

function VehicleGrid({ data, onOpen }: { data: GarageData; onOpen: (id: string) => void }) {
  const total = summarize(data.expenses).total
  const ranked = [...data.vehicles].sort(
    (a, b) =>
      summarize(data.expenses.filter((e) => e.vehicleId === b.id)).total - summarize(data.expenses.filter((e) => e.vehicleId === a.id)).total,
  )
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {ranked.map((v) => (
        <VehicleCard key={v.id} v={v} data={data} total={total} onOpen={onOpen} />
      ))}
    </div>
  )
}

/** The overview on phones: one line per vehicle. The full cards are on the Vehicles page. */
function VehicleRows({ ranked, total, onOpen }: { ranked: { v: Vehicle; total: number }[]; total: number; onOpen: (id: string) => void }) {
  const { formatIDR } = useMoney()
  return (
    <ul className="panel overflow-hidden">
      {ranked.map(({ v, total: spent }) => (
        <li key={v.id} className="border-t border-line first:border-t-0">
          <button type="button" className="vrow" onClick={() => onOpen(v.id)}>
            <span className="vrow-ic">
              <VehicleIcon type={v.type} className="size-[18px]" />
            </span>
            <span className="vrow-main">
              <span className="vrow-t">{v.name}</span>
              <Plate plate={v.plate} size="sm" />
            </span>
            <span className="vrow-r">
              <b>{formatIDR(spent)}</b>
              <span className="font-mono text-[11px] text-muted">{total ? ((spent / total) * 100).toFixed(0) : 0}%</span>
            </span>
            <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden="true" />
          </button>
        </li>
      ))}
    </ul>
  )
}

function NoVehicles({ onAddVehicle }: { onAddVehicle: () => void }) {
  const { t } = useT()
  return (
    <div className="panel flex flex-col items-center gap-3 px-5 py-16 text-center">
      <h2 className="text-[17px] font-semibold tracking-[-0.01em]">{t('vehicles.emptyTitle')}</h2>
      <p className="max-w-[46ch] text-muted">{t('vehicles.emptyText')}</p>
      <button type="button" className="btn primary mt-2" onClick={onAddVehicle}>
        <Plus /> {t('act.addVehicle')}
      </button>
    </div>
  )
}

/** Phone-friendly list of all vehicles (reached from the bottom dock). */
export function VehiclesView({ data, onOpen, onAddVehicle }: { data: GarageData; onOpen: (id: string) => void; onAddVehicle: () => void }) {
  const { t } = useT()
  return (
    <>
      <PageHead
        sub={t('count.vehicles', { count: data.vehicles.length })}
        title={t('nav.vehicles')}
        solo
        actions={
          <button type="button" className="btn primary" onClick={onAddVehicle}>
            <Plus /> <span className="btn-l">{t('act.addVehicle')}</span>
          </button>
        }
      />
      {data.vehicles.length ? <VehicleGrid data={data} onOpen={onOpen} /> : <NoVehicles onAddVehicle={onAddVehicle} />}
    </>
  )
}

export function Overview({
  data,
  onOpen,
  onEditExpense,
  onDeleteExpense,
  onViewAll,
  onAddVehicle,
  onLogExpense,
}: {
  data: GarageData
  onOpen: (id: string) => void
  onEditExpense: (id: string) => void
  onDeleteExpense: (e: Expense) => void
  onViewAll: () => void
  onAddVehicle: () => void
  onLogExpense: () => void
}) {
  const { t, rich, cat } = useT()
  const phone = usePhone()
  const { formatIDR, formatCompact } = useMoney()
  const all = summarize(data.expenses)
  const months = monthly(data.expenses)
  const thisYear = String(new Date().getFullYear())
  const yearTotal = data.expenses.filter((e) => e.date.startsWith(thisYear)).reduce((s, e) => s + e.amount, 0)
  const recent = [...data.expenses].sort((a, b) => b.date.localeCompare(a.date)).slice(0, phone ? 5 : 7)
  const vMap = Object.fromEntries(data.vehicles.map((v) => [v.id, v]))
  const byVehicle = data.vehicles
    .map((v) => ({ v, total: summarize(data.expenses.filter((e) => e.vehicleId === v.id)).total }))
    .sort((a, b) => b.total - a.total)
  // Vehicle shares on the hero meter: amber for the top spender, then lighter neutrals.
  const shades = ['#ffb020', 'rgba(236,238,232,0.78)', 'rgba(236,238,232,0.5)', 'rgba(236,238,232,0.32)']

  return (
    <>
      <PageHead
        sub={`${t('count.vehicles', { count: data.vehicles.length })} · ${t('count.entries', { count: all.count })}`}
        title={t('nav.overview')}
        solo
        actions={
          <>
            {/* Phones: the Vehicles page has this button. */}
            {!phone && (
              <button type="button" className="btn ghost" onClick={onAddVehicle}>
                <Plus /> {t('act.addVehicle')}
              </button>
            )}
            {data.vehicles.length > 0 && (
              <button type="button" className="btn primary" onClick={onLogExpense}>
                <Plus /> <span className="btn-l">{t('act.logExpense')}</span>
              </button>
            )}
          </>
        }
      />

      <section className="hero" aria-label={t('overview.heroAria')}>
        <div className="hero-main">
          <div className="eyebrow">{t('overview.totalAll')}</div>
          <div className="hero-amt">{formatIDR(all.total)}</div>
          <p className="hero-sub">
            {rich('overview.across', {
              entries: <b>{t('count.entries', { count: all.count })}</b>,
              vehicles: <b>{t('count.vehicles', { count: data.vehicles.length })}</b>,
            })}
          </p>
          {all.total > 0 && (
            <>
              <div className="meter" aria-hidden="true">
                {byVehicle.map(({ v, total }, i) => (
                  <span key={v.id} style={{ width: `${(total / all.total) * 100}%`, background: shades[Math.min(i, shades.length - 1)] }} />
                ))}
              </div>
              <ul className="legend">
                {byVehicle.map(({ v, total }, i) => (
                  <li key={v.id}>
                    <span className="sw" style={{ background: shades[Math.min(i, shades.length - 1)] }} />
                    <span className="lg-n">{v.name}</span>
                    <span className="lg-v">{formatCompact(total)}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
        <div className="hero-side">
          <div>
            <div className="eyebrow">{t('overview.spentIn', { year: thisYear })}</div>
            <div className="hs-v">{formatIDR(yearTotal)}</div>
            <div className="hs-s">{all.total ? t('overview.pctOfAll', { pct: ((yearTotal / all.total) * 100).toFixed(0) }) : t('overview.nothingYet')}</div>
          </div>
          <div>
            <div className="eyebrow">{t('overview.avgPerEntry')}</div>
            <div className="hs-v">{formatIDR(all.count ? all.total / all.count : 0)}</div>
            <div className="hs-s">{t('overview.meanTx')}</div>
          </div>
        </div>
      </section>

      <section className="grid gap-5 lg:grid-cols-5">
        <div className="panel padded lg:col-span-3">
          <div className="block-head">
            <h2>{t('chart.monthly')}</h2>
          </div>
          <MonthlyChart data={months} />
        </div>
        <div className="panel padded lg:col-span-2">
          <div className="block-head">
            <h2>{t('chart.byCategory')}</h2>
          </div>
          <CategoryBar categories={all.categories} total={all.total} height="h-2" />
          <ul className="mt-4 flex flex-col">
            {all.categories.map(([c, v]) => (
              <li key={c} className="flex items-center gap-3 border-t border-line py-2.5 text-sm first:border-t-0">
                <CategoryDot category={c} />
                <span className="min-w-0 flex-1 truncate font-medium">{cat(c)}</span>
                <span className="font-mono text-[11px] text-muted">{((v / all.total) * 100).toFixed(1)}%</span>
                <span className="text-right whitespace-nowrap text-ink-2">{formatIDR(v)}</span>
              </li>
            ))}
            {!all.categories.length && <li className="py-2.5 text-sm text-muted">{t('empty.expenses')}</li>}
          </ul>
        </div>
      </section>

      <section className="flex flex-col gap-3.5">
        <div className="block-head mb-0">
          <h2>{t('nav.vehicles')}</h2>
        </div>
        {!data.vehicles.length ? (
          <NoVehicles onAddVehicle={onAddVehicle} />
        ) : phone ? (
          <VehicleRows ranked={byVehicle} total={all.total} onOpen={onOpen} />
        ) : (
          <VehicleGrid data={data} onOpen={onOpen} />
        )}
      </section>

      {recent.length > 0 && phone && (
        <section className="flex flex-col gap-3.5">
          <div className="block-head mb-0">
            <h2>{t('overview.recent')}</h2>
            <button type="button" onClick={onViewAll} className="textlink">
              {t('overview.viewAll', { count: data.expenses.length })} <ArrowUpRight />
            </button>
          </div>
          <div className="panel">
            <RecentRows rows={recent} vehicles={vMap} onEdit={(e) => onEditExpense(e.id)} onDelete={onDeleteExpense} />
          </div>
        </section>
      )}

      {recent.length > 0 && !phone && (
        <section className="panel padded">
          <div className="block-head">
            <h2>{t('overview.recent')}</h2>
            <button type="button" onClick={onViewAll} className="textlink">
              {t('overview.viewAll', { count: data.expenses.length })} <ArrowUpRight />
            </button>
          </div>
          <ul>
            {recent.map((e) => {
              const v = vMap[e.vehicleId]
              return (
                <li key={e.id}>
                  <button
                    type="button"
                    onClick={() => onEditExpense(e.id)}
                    className="listrow -mx-2 w-[calc(100%+16px)] rounded-ds-sm px-2 hover:bg-surface-2"
                    aria-label={t('overview.editAria', { name: e.description || cat(e.category), amount: formatIDR(e.amount) })}
                  >
                    <span className="hidden w-24 shrink-0 font-mono text-[11.5px] text-muted sm:block">{formatDate(e.date)}</span>
                    <span className="lr-main">
                      <span className="lr-t">{e.description || cat(e.category)}</span>
                      <span className="lr-s flex items-center gap-1.5">
                        <span className="size-1.5 shrink-0 rounded-full" style={{ background: categoryColor(e.category) }} />
                        {cat(e.category)}
                        {v && <> · {v.name}</>}
                        <span className="sm:hidden"> · {formatDate(e.date)}</span>
                      </span>
                    </span>
                    {v && (
                      <span className="hidden md:block">
                        <Plate plate={v.plate} size="sm" />
                      </span>
                    )}
                    <span className="lr-amt shrink-0 text-right sm:w-32">{formatIDR(e.amount)}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      )}
    </>
  )
}

