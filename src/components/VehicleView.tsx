import { useState } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { categoryColor, formatCompact, formatDate, formatIDR, formatKm, type Expense, type Vehicle } from '../data'
import { ExpenseTable } from './ExpenseTable'
import { monthly, summarize } from '../store'
import { MonthlyChart } from './MonthlyChart'
import { CategoryBar, Plate, Stat, VehicleIcon } from './ui'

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
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-3">
          <Plate plate={vehicle.plate} size="lg" />
          <div>
            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{vehicle.name}</h1>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
              <VehicleIcon type={vehicle.type} /> <span className="capitalize">{vehicle.type}</span> · {vehicle.year} · {vehicle.powertrain}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <button className="btn-secondary" onClick={onEditVehicle}>
            <Pencil className="size-4" /> Edit
          </button>
          <button className="btn-secondary text-danger" onClick={onDeleteVehicle} aria-label="Delete vehicle">
            <Trash2 className="size-4" />
          </button>
          <button className="btn-primary" onClick={onAdd}>
            <Plus className="size-4" /> Add expense
          </button>
        </div>
      </header>

      <section className="grid grid-cols-2 gap-6 rounded-2xl border border-line bg-white p-6 lg:grid-cols-4">
        <Stat label="Total spend" value={formatCompact(s.total)} sub={formatIDR(s.total)} />
        <Stat label="Entries" value={s.count} sub={s.last ? `latest ${formatDate(s.last.date)}` : 'none yet'} />
        <Stat label="Odometer" value={s.odometer.toLocaleString('en-US')} sub={span > 0 ? `${formatKm(span)} logged` : 'km, last recorded'} />
        <Stat
          label="Last service"
          value={lastService ? formatDate(lastService.date).slice(3) : '—'}
          sub={lastService ? `at ${formatKm(lastService.odometer)}` : 'no service logged'}
        />
      </section>

      <section className="grid gap-6 lg:grid-cols-5">
        <div className="rounded-2xl border border-line bg-white p-6 lg:col-span-3">
          <h2 className="mb-4 text-sm font-semibold">Monthly spend</h2>
          <MonthlyChart data={monthly(expenses)} />
        </div>
        <div className="rounded-2xl border border-line bg-white p-6 lg:col-span-2">
          <h2 className="mb-4 text-sm font-semibold">By category</h2>
          <CategoryBar categories={s.categories} total={s.total} height="h-3" />
          <ul className="mt-5 flex flex-col gap-1">
            {s.categories.map(([c, v]) => (
              <li key={c}>
                <button
                  onClick={() => setFilter(filter === c ? null : c)}
                  className={`flex w-full items-center gap-3 rounded-lg px-2 py-2 text-sm transition ${filter === c ? 'bg-ink text-paper' : 'hover:bg-paper'}`}
                >
                  <span className="size-2 rounded-full" style={{ background: categoryColor(c) }} />
                  <span className="flex-1 text-left">{c}</span>
                  <span className="font-mono">{formatIDR(v)}</span>
                </button>
              </li>
            ))}
            {!s.categories.length && <li className="text-sm text-muted">No expenses yet.</li>}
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
    </div>
  )
}
