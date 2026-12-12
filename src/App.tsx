// @refresh reset
// App owns the data-loading hooks; remount it on hot updates so a changed hook
// list in useGarage never reuses stale hook state.
import { useEffect, useState } from 'react'
import { Database, Loader2, Plus, RefreshCw } from 'lucide-react'
import type { Expense, Vehicle } from './data'
import { useGarage } from './store'
import { SECURITY, Sidebar, TRANSACTIONS } from './components/Sidebar'
import { SecurityView } from './components/SecurityView'
import { Overview } from './components/Overview'
import { VehicleView } from './components/VehicleView'
import { ExpenseTable } from './components/ExpenseTable'
import { ExpenseForm, VehicleForm } from './components/Forms'
import { Modal } from './components/ui'

type Dialog =
  | { kind: 'vehicle'; vehicle?: Vehicle }
  | { kind: 'expense'; expense?: Expense; vehicleId?: string }
  | null

export default function App() {
  const garage = useGarage()
  const { data, loadError, reload } = garage
  const [current, setCurrent] = useState<string | null>(null)
  const [dialog, setDialog] = useState<Dialog>(null)
  const [txCategory, setTxCategory] = useState<string | null>(null)
  const [toast, setToast] = useState<{ text: string; error?: boolean } | null>(null)
  const close = () => setDialog(null)

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), toast.error ? 6000 : 2500)
    return () => clearTimeout(t)
  }, [toast])

  if (!data) {
    return (
      <div className="grid min-h-screen place-items-center bg-paper p-6 text-ink">
        {loadError ? (
          <div className="flex max-w-sm flex-col items-center gap-4 text-center">
            <div className="grid size-12 place-items-center rounded-xl bg-ink text-accent">
              <Database className="size-5" />
            </div>
            <div>
              <h1 className="text-lg font-semibold">Can't open the garage database</h1>
              <p className="mt-1 text-sm text-muted">{loadError}</p>
            </div>
            <button className="btn-primary" onClick={reload}>
              <RefreshCw className="size-4" /> Try again
            </button>
          </div>
        ) : (
          <Loader2 className="size-6 animate-spin text-muted" aria-label="Loading" />
        )}
      </div>
    )
  }

  /** Run a database action and report failures without losing the UI state. */
  const attempt = async <T,>(fn: () => Promise<T>, ok?: string) => {
    try {
      const r = await fn()
      if (ok) setToast({ text: ok })
      return r
    } catch (e) {
      setToast({ text: (e as Error).message, error: true })
      throw e
    }
  }

  const vehicle = data.vehicles.find((v) => v.id === current) ?? null
  const maxOdo = (vid: string) => data.expenses.filter((e) => e.vehicleId === vid).reduce((m, e) => Math.max(m, e.odometer), 0)

  const select = (id: string | null) => {
    setCurrent(id)
    window.scrollTo({ top: 0 })
  }
  const confirmDelete = async (e: Expense) => {
    if (!confirm(`Delete "${e.description || e.category}"?`)) return false
    await attempt(() => garage.deleteExpense(e.id), 'Expense deleted').catch(() => {})
    return true
  }

  return (
    <div className="flex min-h-screen flex-col bg-paper text-ink lg:flex-row">
      <Sidebar
        data={data}
        current={current === TRANSACTIONS || current === SECURITY ? current : (vehicle?.id ?? null)}
        onSelect={select}
        onAddVehicle={() => setDialog({ kind: 'vehicle' })}
      />

      <main className="min-w-0 flex-1 px-5 py-8 sm:px-8 lg:px-12 lg:py-12">
        <div className="mx-auto max-w-6xl">
          {current === SECURITY ? (
            <SecurityView notify={(text, error) => setToast({ text, error })} />
          ) : current === TRANSACTIONS ? (
            <div className="flex flex-col gap-8">
              <header className="flex flex-col gap-1">
                <p className="text-xs font-medium tracking-[0.12em] text-muted uppercase">Ledger</p>
                <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">All transactions</h1>
              </header>
              <ExpenseTable
                title="All vehicles"
                expenses={data.expenses}
                vehicles={data.vehicles}
                showVehicle
                category={txCategory}
                onCategory={setTxCategory}
                onEdit={(e) => setDialog({ kind: 'expense', expense: e })}
                onDelete={confirmDelete}
                onOpenVehicle={select}
                csvName="garage-transactions"
              />
            </div>
          ) : vehicle ? (
            <VehicleView
              key={vehicle.id}
              vehicle={vehicle}
              allVehicles={data.vehicles}
              expenses={data.expenses.filter((e) => e.vehicleId === vehicle.id)}
              onAdd={() => setDialog({ kind: 'expense', vehicleId: vehicle.id })}
              onEdit={(e) => setDialog({ kind: 'expense', expense: e })}
              onDelete={confirmDelete}
              onEditVehicle={() => setDialog({ kind: 'vehicle', vehicle })}
              onDeleteVehicle={() => {
                if (confirm(`Delete ${vehicle.name} and all its expenses?`)) {
                  attempt(() => garage.deleteVehicle(vehicle.id), 'Vehicle deleted')
                    .then(() => select(null))
                    .catch(() => {})
                }
              }}
            />
          ) : (
            <Overview
              data={data}
              onOpen={select}
              onViewAll={() => select(TRANSACTIONS)}
              onEditExpense={(id) => {
                const e = data.expenses.find((x) => x.id === id)
                if (e) setDialog({ kind: 'expense', expense: e })
              }}
            />
          )}
        </div>
      </main>

      {data.vehicles.length > 0 && current !== SECURITY && (
        <button
          onClick={() => setDialog({ kind: 'expense', vehicleId: vehicle?.id })}
          className="fixed right-5 bottom-5 z-40 flex items-center gap-2 rounded-full bg-accent px-5 py-3 text-sm font-semibold text-ink shadow-xl shadow-ink/20 transition hover:-translate-y-0.5 lg:right-8 lg:bottom-8"
        >
          <Plus className="size-4" /> Log expense
        </button>
      )}

      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 left-1/2 z-[60] max-w-[90vw] -translate-x-1/2 rounded-xl px-4 py-2.5 text-sm shadow-xl ${
            toast.error ? 'bg-danger text-white' : 'bg-ink text-paper'
          }`}
        >
          {toast.text}
        </div>
      )}

      {dialog?.kind === 'vehicle' && (
        <Modal title={dialog.vehicle ? 'Edit vehicle' : 'Add vehicle'} onClose={close}>
          <VehicleForm
            initial={dialog.vehicle}
            onCancel={close}
            onSubmit={async (v) => {
              const id = await garage.saveVehicle(v)
              setToast({ text: v.id ? 'Vehicle updated' : 'Vehicle added' })
              if (!v.id && id) select(id)
              close()
            }}
          />
        </Modal>
      )}

      {dialog?.kind === 'expense' && (
        <Modal title={dialog.expense ? 'Edit expense' : 'Log expense'} onClose={close}>
          <ExpenseForm
            vehicles={data.vehicles}
            initial={dialog.expense}
            defaultVehicleId={dialog.vehicleId}
            suggestedOdometer={maxOdo}
            onCancel={close}
            onSubmit={async (e) => {
              await garage.saveExpense(e)
              setToast({ text: e.id ? 'Expense updated' : 'Expense saved' })
              close()
            }}
            onDelete={
              dialog.expense
                ? async () => {
                    if (await confirmDelete(dialog.expense!)) close()
                  }
                : undefined
            }
          />
        </Modal>
      )}
    </div>
  )
}
