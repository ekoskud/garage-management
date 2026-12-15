import { useRef, useState, type ComponentProps, type FormEvent } from 'react'
import { CATEGORIES, type Expense, type Powertrain, type Vehicle, type VehicleType } from '../data'
import { Field, catStyle } from './ui'
import { InlineConfirm } from './confirm'
import { useT } from '../i18n'

/** Submit helper: shows a busy state and keeps the dialog open with the error if saving fails. */
function useSubmit() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const run = async (fn: () => Promise<void> | void) => {
    setBusy(true)
    setError(null)
    try {
      await fn()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, run }
}

function FormError({ error }: { error: string | null }) {
  if (!error) return null
  return <p className="form-error col-span-2" role="alert">
      {error}
    </p>
}

/** Rupiah field: `value` is plain digits ('' when empty), shown with thousands separators. */
function MoneyInput({
  value,
  onChange,
  ...props
}: { value: string; onChange: (digits: string) => void } & Omit<ComponentProps<'input'>, 'value' | 'onChange'>) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-lg font-medium text-muted">Rp</span>
      <input
        {...props}
        className="input amount pl-13"
        inputMode="numeric"
        value={value ? Number(value).toLocaleString('en-US') : ''}
        onChange={(e) => onChange(e.target.value.replace(/[^\d]/g, ''))}
      />
    </div>
  )
}

export function VehicleForm({
  initial,
  onSubmit,
  onCancel,
}: {
  initial?: Vehicle
  onSubmit: (v: Omit<Vehicle, 'id'> & { id?: string }) => Promise<void> | void
  onCancel: () => void
}) {
  const [name, setName] = useState(initial?.name ?? '')
  const [plate, setPlate] = useState(initial?.plate ?? '')
  const [year, setYear] = useState(String(initial?.year ?? new Date().getFullYear()))
  const [type, setType] = useState<VehicleType>(initial?.type ?? 'car')
  const [powertrain, setPowertrain] = useState<Powertrain>(initial?.powertrain ?? 'Gasoline')
  const [purchasePrice, setPurchasePrice] = useState(String(initial?.purchasePrice ?? ''))
  const { busy, error, run } = useSubmit()
  const { t, vehicleType, powertrain: powertrainLabel } = useT()

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim() || !plate.trim()) return
    run(() =>
      onSubmit({
        id: initial?.id,
        name: name.trim(),
        plate: plate.trim().toUpperCase(),
        year: Number(year) || 0,
        type,
        powertrain,
        purchasePrice: purchasePrice ? Number(purchasePrice) : null,
      }),
    )
  }

  return (
    <form onSubmit={submit} className="grid grid-cols-2 gap-x-3.5 gap-y-4">
      <Field label={t('form.name')} className="col-span-2">
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder={t('form.namePh')} required autoFocus />
      </Field>
      <Field label={t('form.plate')}>
        <input className="input font-mono tracking-[0.06em] uppercase" value={plate} onChange={(e) => setPlate(e.target.value)} placeholder="D 1234 ABC" required />
      </Field>
      <Field label={t('form.year')}>
        <input className="input" type="number" value={year} onChange={(e) => setYear(e.target.value)} min={1900} max={2100} />
      </Field>
      <div className="flex min-w-0 flex-col">
        <span className="field-label" id="vehicle-type-label">{t('form.type')}</span>
        <div className="seg flex" role="group" aria-labelledby="vehicle-type-label">
          {(['car', 'motorcycle'] as const).map((v) => (
            <button type="button" key={v} onClick={() => setType(v)} aria-pressed={type === v} className="min-h-[34px]!">
              {vehicleType(v)}
            </button>
          ))}
        </div>
      </div>
      <Field label={t('form.powertrain')}>
        <select className="input" value={powertrain} onChange={(e) => setPowertrain(e.target.value as Powertrain)}>
          {['Gasoline', 'Diesel', 'EV', 'Hybrid'].map((p) => (
            <option key={p} value={p}>
              {powertrainLabel(p)}
            </option>
          ))}
        </select>
      </Field>
      <Field label={t('form.purchasePrice')} className="col-span-2">
        <MoneyInput value={purchasePrice} onChange={setPurchasePrice} />
      </Field>
      <FormError error={error} />
      <div className="form-actions col-span-2">
        <button type="button" className="btn ghost" onClick={onCancel}>
          {t('common.cancel')}
        </button>
        <button className="btn primary" disabled={busy}>
          {busy ? t('common.saving') : initial ? t('common.saveChanges') : t('act.addVehicle')}
        </button>
      </div>
    </form>
  )
}

export function ExpenseForm({
  vehicles,
  initial,
  defaultVehicleId,
  suggestedOdometer,
  onSubmit,
  onCancel,
  onDelete,
}: {
  vehicles: Vehicle[]
  initial?: Expense
  defaultVehicleId?: string
  suggestedOdometer?: (vehicleId: string) => number
  onSubmit: (e: Omit<Expense, 'id'> & { id?: string }) => Promise<void> | void
  onCancel: () => void
  /** Deletes the expense being edited; the form asks for confirmation first. A rejection keeps the form open. */
  onDelete?: () => Promise<void>
}) {
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const deleteBtn = useRef<HTMLButtonElement>(null)
  const [vehicleId, setVehicleId] = useState(initial?.vehicleId ?? defaultVehicleId ?? vehicles[0]?.id ?? '')
  const [date, setDate] = useState(initial?.date ?? new Date().toISOString().slice(0, 10))
  const [category, setCategory] = useState(initial?.category ?? 'Service')
  const [description, setDescription] = useState(initial?.description ?? '')
  const [odometer, setOdometer] = useState(String(initial?.odometer ?? suggestedOdometer?.(vehicleId) ?? ''))
  const [amount, setAmount] = useState(initial ? String(initial.amount) : '')
  const { busy, error, run } = useSubmit()
  const { t, cat } = useT()

  const categories = CATEGORIES.includes(category as (typeof CATEGORIES)[number]) ? CATEGORIES : [...CATEGORIES, category]

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const amt = Number(amount.replace(/[^\d]/g, ''))
    if (!vehicleId || !date || !amt) return
    run(() => onSubmit({ id: initial?.id, vehicleId, date, category, description: description.trim(), odometer: Number(odometer) || 0, amount: amt }))
  }

  return (
    <form onSubmit={submit} className="grid grid-cols-2 gap-x-3.5 gap-y-4">
      <Field label={t('form.vehicle')} className="col-span-2">
        <select
          className="input"
          value={vehicleId}
          onChange={(e) => {
            setVehicleId(e.target.value)
            if (!initial && suggestedOdometer) setOdometer(String(suggestedOdometer(e.target.value) || ''))
          }}
        >
          {vehicles.map((v) => (
            <option key={v.id} value={v.id}>
              {v.name} · {v.plate}
            </option>
          ))}
        </select>
      </Field>
      <div className="col-span-2 flex flex-col">
        <span className="field-label">{t('form.category')}</span>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('form.category')}>
          {categories.map((c) => (
            <button type="button" key={c} onClick={() => setCategory(c)} aria-pressed={category === c} className="catbtn" style={catStyle(c)}>
              {cat(c)}
            </button>
          ))}
        </div>
      </div>
      <Field label={t('form.description')} className="col-span-2">
        <input className="input" value={description} onChange={(e) => setDescription(e.target.value)} placeholder={t('form.descriptionPh')} />
      </Field>
      <Field label={t('form.date')}>
        <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
      </Field>
      <Field label={t('form.odometer')}>
        <input className="input" type="number" min={0} value={odometer} onChange={(e) => setOdometer(e.target.value)} />
      </Field>
      <Field label={t('form.amount')} className="col-span-2">
        <MoneyInput value={amount} onChange={setAmount} placeholder="0" required autoFocus={!initial} />
      </Field>
      <FormError error={error} />
      {onDelete && confirmingDelete && (
        <InlineConfirm
          className="inline-confirm col-span-2"
          message={t('confirm.deleteExpense', { name: initial?.description || cat(initial?.category ?? '') })}
          confirmLabel={t('confirm.yesDelete')}
          busy={deleting}
          onConfirm={async () => {
            setDeleting(true)
            try {
              await onDelete()
            } catch {
              // The app shows the error as a toast; keep the strip so the user can retry or cancel.
              setDeleting(false)
            }
          }}
          onCancel={() => setConfirmingDelete(false)}
          trigger={deleteBtn}
        />
      )}
      <div className="form-actions col-span-2">
        {onDelete && (
          <button
            ref={deleteBtn}
            type="button"
            className="btn danger-text mr-auto"
            onClick={() => setConfirmingDelete(true)}
            aria-expanded={confirmingDelete}
          >
            {t('common.delete')}
          </button>
        )}
        <div className="ml-auto flex gap-2">
          <button type="button" className="btn ghost" onClick={onCancel}>
            {t('common.cancel')}
          </button>
          <button className="btn primary" disabled={busy}>
            {busy ? t('common.saving') : initial ? t('common.saveChanges') : t('act.addExpense')}
          </button>
        </div>
      </div>
    </form>
  )
}
