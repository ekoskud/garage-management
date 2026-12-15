// @refresh reset
// App owns the data-loading hooks; remount it on hot updates so a changed hook
// list in useGarage never reuses stale hook state.
import { useEffect, useState } from 'react'
import { CircleAlert, CircleCheck, Database, Loader2, Plus, RefreshCw } from 'lucide-react'
import type { Expense, Vehicle } from './data'
import { useGarage } from './store'
import { Dock, SECURITY, Sidebar, TRANSACTIONS, VEHICLES } from './components/Sidebar'
import { SecurityView } from './components/SecurityView'
import { Overview, VehiclesView } from './components/Overview'
import { VehicleView } from './components/VehicleView'
import { ExpenseTable } from './components/ExpenseTable'
import { ExpenseForm, VehicleForm } from './components/Forms'
import { Modal, PageHead } from './components/ui'
import { ConfirmDialog, type ConfirmRequest } from './components/confirm'
import { useT } from './i18n'

type Dialog =
  | { kind: 'vehicle'; vehicle?: Vehicle }
  | { kind: 'expense'; expense?: Expense; vehicleId?: string }
  | null

export default function App() {
  const garage = useGarage()
  const { t, cat } = useT()
  const { data, loadError, reload } = garage
  const [current, setCurrent] = useState<string | null>(null)
  const [dialog, setDialog] = useState<Dialog>(null)
  const [txCategory, setTxCategory] = useState<string | null>(null)
  const [toast, setToast] = useState<{ text: string; error?: boolean } | null>(null)
  const [ask, setAsk] = useState<ConfirmRequest | null>(null)
  const close = () => setDialog(null)

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), toast.error ? 6000 : 2500)
    return () => clearTimeout(t)
  }, [toast])

  if (!data) {
    return (
      <div className="grid min-h-screen place-items-center p-6">
        {loadError ? (
          <div className="flex max-w-sm flex-col items-center gap-4 text-center">
            <div className="grid size-12 place-items-center rounded-ds bg-ink text-accent">
              <Database className="size-5" />
            </div>
            <div>
              <h1 className="text-lg font-semibold">{t('err.cantOpenDb')}</h1>
              <p className="mt-1 text-sm text-muted">{loadError}</p>
            </div>
            <button type="button" className="btn primary" onClick={reload}>
              <RefreshCw /> {t('common.tryAgain')}
            </button>
          </div>
        ) : (
          <Loader2 className="size-6 animate-spin text-muted" aria-label={t('common.loading')} />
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
  const deleteExpense = (e: Expense) => attempt(() => garage.deleteExpense(e.id), t('toast.expenseDeleted'))
  const confirmDelete = (e: Expense) =>
    setAsk({
      title: t('confirm.deleteExpenseTitle'),
      message: t('confirm.deleteExpense', { name: e.description || cat(e.category) }),
      confirmLabel: t('confirm.yesDelete'),
      run: () => deleteExpense(e),
    })

  // Which page is showing: a vehicle id, one of the page constants, or null for the overview.
  const view = current === TRANSACTIONS || current === SECURITY || current === VEHICLES ? current : (vehicle?.id ?? null)
  const logExpense = () => setDialog({ kind: 'expense', vehicleId: vehicle?.id })
  const addVehicle = () => setDialog({ kind: 'vehicle' })

  return (
    <div className="shell">
      <Sidebar data={data} current={view} onSelect={select} onAddVehicle={addVehicle} />

      <main className="app-content">
        {view === SECURITY ? (
          <SecurityView
            data={data}
            notify={(text, error) => setToast({ text, error })}
            onRestore={async (file) => {
              await garage.restoreBackup(file)
              setTxCategory(null) // the restored data may not have this category
            }}
          />
        ) : view === VEHICLES ? (
          <VehiclesView data={data} onOpen={select} onAddVehicle={addVehicle} />
        ) : view === TRANSACTIONS ? (
          <>
            <PageHead
              sub={t('count.transactions', { count: data.expenses.length })}
              title={t('nav.transactions')}
              solo
              actions={
                data.vehicles.length > 0 && (
                  <button type="button" className="btn primary" onClick={logExpense}>
                    <Plus /> <span className="btn-l">{t('act.logExpense')}</span>
                  </button>
                )
              }
            />
            <ExpenseTable
              title={t('table.allVehicles')}
              expenses={data.expenses}
              vehicles={data.vehicles}
              showVehicle
              category={txCategory}
              onCategory={setTxCategory}
              onEdit={(e) => setDialog({ kind: 'expense', expense: e })}
              onDelete={confirmDelete}
              onOpenVehicle={select}
              csvName={t('table.csvName')}
            />
          </>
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
            onDeleteVehicle={() =>
              setAsk({
                title: t('confirm.deleteVehicleTitle'),
                message: t('confirm.deleteVehicle', { name: vehicle.name }),
                confirmLabel: t('confirm.yesDelete'),
                run: () => attempt(() => garage.deleteVehicle(vehicle.id), t('toast.vehicleDeleted')).then(() => select(null)),
              })
            }
          />
        ) : (
          <Overview
            data={data}
            onOpen={select}
            onViewAll={() => select(TRANSACTIONS)}
            onAddVehicle={addVehicle}
            onLogExpense={logExpense}
            onDeleteExpense={confirmDelete}
            onEditExpense={(id) => {
              const e = data.expenses.find((x) => x.id === id)
              if (e) setDialog({ kind: 'expense', expense: e })
            }}
          />
        )}
      </main>

      <Dock current={view} onSelect={select} />

      {toast && (
        <div role={toast.error ? 'alert' : 'status'} className={`toast ${toast.error ? 'err' : 'ok'}`}>
          {toast.error ? <CircleAlert aria-hidden="true" /> : <CircleCheck aria-hidden="true" />}
          <span>{toast.text}</span>
        </div>
      )}

      {dialog?.kind === 'vehicle' && (
        <Modal title={dialog.vehicle ? t('modal.editVehicle') : t('act.addVehicle')} onClose={close}>
          <VehicleForm
            initial={dialog.vehicle}
            onCancel={close}
            onSubmit={async (v) => {
              const id = await garage.saveVehicle(v)
              setToast({ text: v.id ? t('toast.vehicleUpdated') : t('toast.vehicleAdded') })
              if (!v.id && id) select(id)
              close()
            }}
          />
        </Modal>
      )}

      {dialog?.kind === 'expense' && (
        <Modal title={dialog.expense ? t('modal.editExpense') : t('act.logExpense')} onClose={close}>
          <ExpenseForm
            vehicles={data.vehicles}
            initial={dialog.expense}
            defaultVehicleId={dialog.vehicleId}
            suggestedOdometer={maxOdo}
            onCancel={close}
            onSubmit={async (e) => {
              await garage.saveExpense(e)
              setToast({ text: e.id ? t('toast.expenseUpdated') : t('toast.expenseSaved') })
              close()
            }}
            onDelete={
              dialog.expense
                ? async () => {
                    await deleteExpense(dialog.expense!)
                    close()
                  }
                : undefined
            }
          />
        </Modal>
      )}

      {ask && <ConfirmDialog request={ask} onClose={() => setAsk(null)} />}
    </div>
  )
}
