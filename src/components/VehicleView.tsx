import { useState } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { formatDate, formatKm, formatMonthYear, type Expense, type Vehicle } from '../data'
import { ExpenseTable } from './ExpenseTable'
import { monthly, summarize } from '../store'
import { MonthlyChart } from './MonthlyChart'
import { CategoryBar, PageHead, Plate, Stat, catStyle } from './ui'
import { useT } from '../i18n'
import { useMoney } from '../privacy'
import { usePhone } from '../phone'

export function VehicleView({
  vehicle,
  allVehicles,
  expenses,
  onAdd,
  onEdit,
  onDelete,
  onEditVehicle,
  onDeleteVehicle,
}: {
  vehicle: Vehicle
  allVehicles: Vehicle[]
  expenses: Expense[]
  onAdd: () => void
  onEdit: (e: Expense) => void
  onDelete: (e: Expense) => void
  onEditVehicle: () => void
  onDeleteVehicle: () => void
}) {
  const [filter, setFilter] = useState<string | null>(null)
  const { t, cat, vehicleType, powertrain } = useT()
  const { formatIDR } = useMoney()
  const phone = usePhone()
  const s = summarize(expenses)
  const lastService = [...expenses].filter((e) => e.category === 'Service').sort((a, b) => b.date.localeCompare(a.date))[0]
  const minOdo = expenses.length ? Math.min(...expenses.map((e) => e.odometer)) : 0
  const span = s.odometer - minOdo
  const bought = vehicle.purchasePrice != null && t('vehicle.boughtFor', { amount: formatIDR(vehicle.purchasePrice) })
  const manage = (
    <>
      <button type="button" className={`btn ghost ${phone ? 'sm' : ''}`} onClick={onEditVehicle}>
        <Pencil /> {t('common.edit')}
      </button>
      <button
        type="button"
        className={`btn ghost flex-none! text-bad ${phone ? 'sm px-2.5!' : 'px-3!'}`}
        onClick={onDeleteVehicle}
        aria-label={t('vehicle.deleteAria')}
        title={t('vehicle.deleteAria')}
      >
        <Trash2 />
      </button>
    </>
  )

  return (
    <>
      <PageHead
        solo
        sub={
          <>
            {vehicleType(vehicle.type)} · {vehicle.year} · {powertrain(vehicle.powertrain)}
            {bought && !phone && <> · {bought}</>}
          </>
        }
        title={
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <h1 className="min-w-0 break-words">{vehicle.name}</h1>
            {!phone && <Plate plate={vehicle.plate} size="lg" />}
          </div>
        }
        actions={
          <>
            {!phone && manage}
            <button type="button" className="btn primary" onClick={onAdd}>
              <Plus /> <span className="btn-l">{t('act.addExpense')}</span>
            </button>
          </>
        }
      />

      {phone && (
        <div className="flex items-center gap-2">
          <div className="mr-auto flex min-w-0 flex-col items-start gap-1.5">
            <Plate plate={vehicle.plate} size="lg" />
            {bought && <span className="text-[13px] text-muted">{bought}</span>}
          </div>
          {manage}
        </div>
      )}

      <section className="stats" aria-label={t('vehicle.summaryAria')}>
        <Stat label={t('vehicle.totalSpend')} value={formatIDR(s.total)} sub={t('count.entries', { count: s.count })} />
        <Stat
          label={t('vehicle.latestEntry')}
          value={s.last ? formatDate(s.last.date) : '—'}
          sub={s.last ? s.last.description || cat(s.last.category) : t('vehicle.noneYet')}
        />
        <Stat
          label={t('vehicle.odometer')}
          value={formatKm(s.odometer)}
          sub={span > 0 ? t('vehicle.logged', { km: formatKm(span) }) : t('vehicle.lastRecorded')}
        />
        <Stat
          label={t('vehicle.lastService')}
          value={lastService ? formatMonthYear(lastService.date) : '—'}
          sub={lastService ? t('vehicle.atKm', { km: formatKm(lastService.odometer) }) : t('vehicle.noService')}
        />
      </section>

      <section className="grid gap-5 lg:grid-cols-5">
        <div className="panel padded lg:col-span-3">
          <div className="block-head">
            <h2>{t('chart.monthly')}</h2>
          </div>
          <MonthlyChart data={monthly(expenses)} />
        </div>
        <div className="panel padded lg:col-span-2">
          <div className="block-head">
            <h2>{t('chart.byCategory')}</h2>
            {filter && (
              <button type="button" className="textlink" onClick={() => setFilter(null)}>
                {t('vehicle.clearFilter')}
              </button>
            )}
          </div>
          <CategoryBar categories={s.categories} total={s.total} height="h-2" />
          <ul className="mt-3 flex flex-col gap-0.5">
            {s.categories.map(([c, v]) => (
              <li key={c}>
                <button
                  type="button"
                  onClick={() => setFilter(filter === c ? null : c)}
                  aria-pressed={filter === c}
                  style={catStyle(c)}
                  className={`flex w-full items-center gap-3 rounded-full px-3 py-2 text-sm transition ${
                    filter === c ? 'bg-ink text-on-primary' : 'hover:bg-surface-3'
                  }`}
                >
                  <span className="size-2 rounded-full bg-(--c)" />
                  <span className="flex-1 text-left font-medium">{cat(c)}</span>
                  <span className={filter === c ? '' : 'text-ink-2'}>{formatIDR(v)}</span>
                </button>
              </li>
            ))}
            {!s.categories.length && <li className="py-2 text-sm text-muted">{t('empty.expenses')}</li>}
          </ul>
        </div>
      </section>

      <ExpenseTable
        expenses={expenses}
        vehicles={allVehicles}
        category={filter}
        onCategory={setFilter}
        onEdit={onEdit}
        onDelete={onDelete}
        csvName={vehicle.plate.replace(/\s+/g, '-').toLowerCase()}
      />
    </>
  )
}
