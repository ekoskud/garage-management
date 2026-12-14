import { useState, type FormEvent } from 'react'
import { CATEGORIES, type Expense, type Powertrain, type Vehicle, type VehicleType } from '../data'
import { Field, catStyle } from './ui'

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
  const { busy, error, run } = useSubmit()

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim() || !plate.trim()) return
    run(() => onSubmit({ id: initial?.id, name: name.trim(), plate: plate.trim().toUpperCase(), year: Number(year) || 0, type, powertrain }))
  }

  return (
    <form onSubmit={submit} className="grid grid-cols-2 gap-x-3.5 gap-y-4">
      <Field label="Name" className="col-span-2">
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Honda Civic" required autoFocus />
      </Field>
      <Field label="Plate number">
        <input className="input font-mono tracking-[0.06em] uppercase" value={plate} onChange={(e) => setPlate(e.target.value)} placeholder="D 1234 ABC" required />
      </Field>
      <Field label="Year">
        <input className="input" type="number" value={year} onChange={(e) => setYear(e.target.value)} min={1900} max={2100} />
      </Field>
      <div className="flex min-w-0 flex-col">
        <span className="field-label" id="vehicle-type-label">Type</span>
        <div className="seg flex" role="group" aria-labelledby="vehicle-type-label">
          {(['car', 'motorcycle'] as const).map((t) => (
            <button type="button" key={t} onClick={() => setType(t)} aria-pressed={type === t} className="min-h-[34px]! capitalize">
              {t}
            </button>
          ))}
        </div>
      </div>
      <Field label="Powertrain">
        <select className="input" value={powertrain} onChange={(e) => setPowertrain(e.target.value as Powertrain)}>
          {['Gasoline', 'Diesel', 'EV', 'Hybrid'].map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
      </Field>
      <FormError error={error} />
      <div className="form-actions col-span-2">
        <button type="button" className="btn ghost" onClick={onCancel}>
          Cancel
        </button>
        <button className="btn primary" disabled={busy}>
          {busy ? 'Saving…' : initial ? 'Save changes' : 'Add vehicle'}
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
  onDelete?: () => void
}) {
  const [vehicleId, setVehicleId] = useState(initial?.vehicleId ?? defaultVehicleId ?? vehicles[0]?.id ?? '')
  const [date, setDate] = useState(initial?.date ?? new Date().toISOString().slice(0, 10))
  const [category, setCategory] = useState(initial?.category ?? 'Service')
  const [description, setDescription] = useState(initial?.description ?? '')
  const [odometer, setOdometer] = useState(String(initial?.odometer ?? suggestedOdometer?.(vehicleId) ?? ''))
  const [amount, setAmount] = useState(initial ? String(initial.amount) : '')
  const { busy, error, run } = useSubmit()

  const categories = CATEGORIES.includes(category as (typeof CATEGORIES)[number]) ? CATEGORIES : [...CATEGORIES, category]

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const amt = Number(amount.replace(/[^\d]/g, ''))
    if (!vehicleId || !date || !amt) return
    run(() => onSubmit({ id: initial?.id, vehicleId, date, category, description: description.trim(), odometer: Number(odometer) || 0, amount: amt }))
  }

  return (
    <form onSubmit={submit} className="grid grid-cols-2 gap-x-3.5 gap-y-4">
      <Field label="Vehicle" className="col-span-2">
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
        <span className="field-label">Category</span>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Category">
          {categories.map((c) => (
            <button type="button" key={c} onClick={() => setCategory(c)} aria-pressed={category === c} className="catbtn" style={catStyle(c)}>
              {c}
            </button>
          ))}
        </div>
      </div>
      <Field label="Description" className="col-span-2">
        <input className="input" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="e.g. Ganti Oli" />
      </Field>
      <Field label="Date">
        <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
      </Field>
      <Field label="Odometer (km)">
        <input className="input" type="number" min={0} value={odometer} onChange={(e) => setOdometer(e.target.value)} />
      </Field>
      <Field label="Amount (IDR)" className="col-span-2">
        <div className="relative">
          <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-lg font-medium text-muted">Rp</span>
          <input
            className="input amount pl-13"
            inputMode="numeric"
            value={amount ? Number(amount.replace(/[^\d]/g, '')).toLocaleString('en-US') : ''}
            onChange={(e) => setAmount(e.target.value.replace(/[^\d]/g, ''))}
            placeholder="0"
            required
            autoFocus={!initial}
          />
        </div>
      </Field>
      <FormError error={error} />
      <div className="form-actions col-span-2">
        {onDelete && (
          <button type="button" className="btn danger-text mr-auto" onClick={onDelete}>
            Delete
          </button>
        )}
        <div className="ml-auto flex gap-2">
          <button type="button" className="btn ghost" onClick={onCancel}>
            Cancel
          </button>
          <button className="btn primary" disabled={busy}>
            {busy ? 'Saving…' : initial ? 'Save changes' : 'Add expense'}
          </button>
        </div>
      </div>
    </form>
  )
}
