import { useState } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { formatDate, formatIDR, formatKm, type Expense, type Vehicle } from '../data'
import { ExpenseTable } from './ExpenseTable'
import { monthly, summarize } from '../store'
import { MonthlyChart } from './MonthlyChart'
import { CategoryBar, PageHead, Plate, Stat, catStyle, plural } from './ui'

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
  const s = summarize(expenses)
  const lastService = [...expenses].filter((e) => e.category === 'Service').sort((a, b) => b.date.localeCompare(a.date))[0]
  const minOdo = expenses.length ? Math.min(...expenses.map((e) => e.odometer)) : 0
  const span = s.odometer - minOdo

  return (
    <>
      <PageHead
        sub={
          <>
            {vehicle.type} · {vehicle.year} · {vehicle.powertrain}
          </>
        }
        title={
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <h1 className="min-w-0 break-words">{vehicle.name}</h1>
            <Plate plate={vehicle.plate} size="lg" />
          </div>
        }
        actions={
          <>
            <button type="button" className="btn ghost" onClick={onEditVehicle}>
              <Pencil /> Edit
            </button>
            <button type="button" className="btn ghost flex-none! px-3! text-bad" onClick={onDeleteVehicle} aria-label="Delete vehicle" title="Delete vehicle">
              <Trash2 />
            </button>
            <button type="button" className="btn primary" onClick={onAdd}>
              <Plus /> Add expense
            </button>
          </>
        }
      />

      <section className="stats" aria-label="Vehicle summary">
        <Stat label="Total spend" value={formatIDR(s.total)} sub={plural(s.count, 'entry', 'entries')} />
        <Stat label="Latest entry" value={s.last ? formatDate(s.last.date) : '—'} sub={s.last ? s.last.description || s.last.category : 'none yet'} />
        <Stat label="Odometer" value={formatKm(s.odometer)} sub={span > 0 ? `${formatKm(span)} logged` : 'last recorded'} />
        <Stat
          label="Last service"
          value={lastService ? formatDate(lastService.date).slice(3) : '—'}
          sub={lastService ? `at ${formatKm(lastService.odometer)}` : 'no service logged'}
        />
      </section>

      <section className="grid gap-5 lg:grid-cols-5">
        <div className="panel padded lg:col-span-3">
          <div className="block-head">
            <h2>Monthly spend</h2>
          </div>
          <MonthlyChart data={monthly(expenses)} />
        </div>
        <div className="panel padded lg:col-span-2">
          <div className="block-head">
            <h2>By category</h2>
            {filter && (
              <button type="button" className="textlink" onClick={() => setFilter(null)}>
                Clear filter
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
                  <span className="flex-1 text-left font-medium">{c}</span>
                  <span className={filter === c ? '' : 'text-ink-2'}>{formatIDR(v)}</span>
                </button>
              </li>
            ))}
            {!s.categories.length && <li className="py-2 text-sm text-muted">No expenses yet.</li>}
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
