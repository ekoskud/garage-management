import { useState } from 'react'
import { Car, LayoutDashboard, Lock, Plus, Receipt, SlidersHorizontal } from 'lucide-react'
import { formatCompact, type GarageData } from '../data'
import { summarize } from '../store'
import { downloadBackup } from '../api'
import { useAuth } from '../auth/context'
import { BrandMark, BrandName, HubLink, ThemeButton } from './chrome'
import { VehicleIcon } from './ui'

export const TRANSACTIONS = '__transactions'
export const SECURITY = '__security'
export const VEHICLES = '__vehicles'

/** Backup download and PDF export, with busy flags (used by the Settings page). */
export function useDataActions(notify: (text: string, error?: boolean) => void) {
  const [exporting, setExporting] = useState(false)
  const [backingUp, setBackingUp] = useState(false)

  const backup = async () => {
    setBackingUp(true)
    try {
      await downloadBackup()
    } catch (e) {
      notify('Backup failed: ' + (e as Error).message, true)
    } finally {
      setBackingUp(false)
    }
  }

  const exportPdf = async (data: GarageData) => {
    setExporting(true)
    try {
      const { exportGaragePdf } = await import('../pdf')
      exportGaragePdf(data)
    } catch (e) {
      notify('Could not create the PDF: ' + (e as Error).message, true)
    } finally {
      setExporting(false)
    }
  }

  return { backup, backingUp, exportPdf, exporting }
}

const page = (active: boolean) => (active ? ('page' as const) : undefined)

/** Sidebar on wide screens; below 900px it becomes the top bar (brand + tools). */
export function Sidebar({
  data,
  current,
  onSelect,
  onAddVehicle,
}: {
  data: GarageData
  current: string | null
  onSelect: (id: string | null) => void
  onAddVehicle: () => void
}) {
  const { lock } = useAuth()

  return (
    <aside className="side">
      <a
        className="brand"
        href="#"
        aria-label="Garasi, overview"
        onClick={(e) => {
          e.preventDefault()
          onSelect(null)
        }}
      >
        <BrandMark />
        <BrandName />
      </a>

      <nav className="navlist" aria-label="Pages">
        <button type="button" className="nav-item" aria-current={page(current === null)} onClick={() => onSelect(null)}>
          <LayoutDashboard /> <span className="lbl">Overview</span>
        </button>
        <button type="button" className="nav-item" aria-current={page(current === TRANSACTIONS)} onClick={() => onSelect(TRANSACTIONS)}>
          <Receipt /> <span className="lbl">Transactions</span>
          <span className="n">{data.expenses.length}</span>
        </button>

        <div className="nav-group eyebrow">Vehicles</div>
        {data.vehicles.map((v) => {
          const s = summarize(data.expenses.filter((e) => e.vehicleId === v.id))
          return (
            <button
              type="button"
              key={v.id}
              className="nav-item"
              aria-current={page(current === v.id)}
              onClick={() => onSelect(v.id)}
              title={`${v.name} · ${v.plate}`}
            >
              <VehicleIcon type={v.type} /> <span className="lbl">{v.name}</span>
              <span className="n">{formatCompact(s.total)}</span>
            </button>
          )
        })}
        <button type="button" className="nav-item add" onClick={onAddVehicle}>
          <Plus /> <span className="lbl">Add vehicle</span>
        </button>

        <div className="nav-group eyebrow">Settings</div>
        <button type="button" className="nav-item" aria-current={page(current === SECURITY)} onClick={() => onSelect(SECURITY)}>
          <SlidersHorizontal /> <span className="lbl">Settings</span>
        </button>
      </nav>

      <div className="tools">
        <HubLink />
        <ThemeButton />
        <button type="button" className="iconbtn" onClick={lock} title="Lock" aria-label="Lock Garasi">
          <Lock />
        </button>
      </div>
    </aside>
  )
}

/** Floating bottom dock for phones (below 900px). */
export function Dock({ current, onSelect }: { current: string | null; onSelect: (id: string | null) => void }) {
  const vehicleActive = current !== null && current !== TRANSACTIONS && current !== SECURITY
  const items = [
    { id: null, label: 'Overview', Icon: LayoutDashboard, active: current === null },
    { id: TRANSACTIONS, label: 'Transactions', Icon: Receipt, active: current === TRANSACTIONS },
    { id: VEHICLES, label: 'Vehicles', Icon: Car, active: vehicleActive },
    { id: SECURITY, label: 'Settings', Icon: SlidersHorizontal, active: current === SECURITY },
  ]
  return (
    <nav className="dock" aria-label="Pages">
      {items.map(({ id, label, Icon, active }) => (
        <button type="button" key={label} className="dock-item" aria-current={page(active)} onClick={() => onSelect(id)}>
          <Icon />
          <span className="max-w-full truncate">{label}</span>
        </button>
      ))}
    </nav>
  )
}
