import { useState, type FormEvent } from 'react'
import { CATEGORIES, type Expense, type Powertrain, type Vehicle, type VehicleType } from '../data'
import { Field } from './ui'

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
  return <p className="col-span-2 rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">{error}</p>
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
    <form onSubmit={submit} className="grid grid-cols-2 gap-4">
      <Field label="Name" className="col-span-2">
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Honda Civic" required autoFocus />
      </Field>
      <Field label="Plate number">
        <input className="input font-mono uppercase" value={plate} onChange={(e) => setPlate(e.target.value)} placeholder="D 1234 ABC" required />
      </Field>
      <Field label="Year">
        <input className="input font-mono" type="number" value={year} onChange={(e) => setYear(e.target.value)} min={1900} max={2100} />
      </Field>
      <Field label="Type">
        <div className="grid grid-cols-2 gap-1 rounded-lg bg-line/60 p-1">
          {(['car', 'motorcycle'] as const).map((t) => (
            <button
              type="button"
              key={t}
              onClick={() => setType(t)}
              className={`rounded-md py-1.5 text-sm capitalize ${type === t ? 'bg-white font-medium shadow-sm' : 'text-muted'}`}
            >
              {t}
            </button>
          ))}
        </div>
      </Field>
      <Field label="Powertrain">
        <select className="input" value={powertrain} onChange={(e) => setPowertrain(e.target.value as Powertrain)}>
          {['Gasoline', 'Diesel', 'EV', 'Hybrid'].map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
      </Field>
      <FormError error={error} />
      <div className="col-span-2 mt-2 flex justify-end gap-2">
        <button type="button" className="btn-secondary" onClick={onCancel}>
          Cancel
        </button>
        <button className="btn-primary disabled:opacity-60" disabled={busy}>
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
    <form onSubmit={submit} className="grid grid-cols-2 gap-4">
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
      <Field label="Category" className="col-span-2">
        <div className="flex flex-wrap gap-1.5">
          {categories.map((c) => (
            <button
              type="button"
              key={c}
              onClick={() => setCategory(c)}
              className={`rounded-full border px-3 py-1 text-sm transition-colors ${
                category === c ? 'border-ink bg-ink text-paper' : 'border-line bg-white text-ink hover:border-ink/40'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </Field>
      <Field label="Description" className="col-span-2">
        <input className="input" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="e.g. Ganti Oli" />
      </Field>
      <Field label="Date">
        <input className="input font-mono" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
      </Field>
      <Field label="Odometer (km)">
        <input className="input font-mono" type="number" min={0} value={odometer} onChange={(e) => setOdometer(e.target.value)} />
      </Field>
      <Field label="Amount (IDR)" className="col-span-2">
        <div className="relative">
          <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted">Rp</span>
          <input
            className="input w-full pl-10 font-mono text-lg"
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
      <div className="col-span-2 mt-2 flex items-center gap-2">
        {onDelete && (
          <button type="button" className="btn-ghost mr-auto text-danger" onClick={onDelete}>
            Delete
          </button>
        )}
        <div className="ml-auto flex gap-2">
          <button type="button" className="btn-secondary" onClick={onCancel}>
            Cancel
          </button>
          <button className="btn-primary disabled:opacity-60" disabled={busy}>
            {busy ? 'Saving…' : initial ? 'Save changes' : 'Add expense'}
          </button>
        </div>
      </div>
    </form>
  )
}
