import { useState } from 'react'
import { Database, FileText, HardDriveDownload, House, LayoutGrid, Loader2, Lock, Plus, Receipt, ShieldCheck, Warehouse } from 'lucide-react'
import { formatCompact, type GarageData } from '../data'
import { summarize } from '../store'
import { downloadBackup } from '../api'
import { useAuth } from '../auth/context'
import { useHubUrl } from '../hub'
import { Plate } from './ui'

export const TRANSACTIONS = '__transactions'
export const SECURITY = '__security'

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
  const hubUrl = useHubUrl()
  const [exporting, setExporting] = useState(false)
  const [backingUp, setBackingUp] = useState(false)

  const backup = async () => {
    setBackingUp(true)
    try {
      await downloadBackup()
    } catch (e) {
      alert('Backup failed: ' + (e as Error).message)
    } finally {
      setBackingUp(false)
    }
  }

  const exportPdf = async () => {
    setExporting(true)
    try {
      const { exportGaragePdf } = await import('../pdf')
      exportGaragePdf(data)
    } catch (e) {
      alert('Could not create the PDF: ' + (e as Error).message)
    } finally {
      setExporting(false)
    }
  }

  const item = (active: boolean) =>
    `flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition ${active ? 'bg-paper text-ink' : 'text-paper/70 hover:bg-white/5 hover:text-paper'}`

  return (
    <aside className="flex shrink-0 flex-col bg-ink text-paper lg:sticky lg:top-0 lg:h-screen lg:w-72">
      <div className="flex items-center gap-2.5 px-5 pt-5 pb-4 lg:pt-7 lg:pb-6">
        <div className="grid size-8 place-items-center rounded-lg bg-accent text-ink">
          <Warehouse className="size-4.5" />
        </div>
        <div>
          <div className="text-sm leading-tight font-semibold">Garasi</div>
          <div className="text-[11px] leading-tight text-paper/50">Personal vehicle ledger</div>
        </div>
        <button
          onClick={lock}
          className="ml-auto grid size-8 place-items-center rounded-lg text-paper/55 transition hover:bg-white/10 hover:text-paper"
          title="Lock Garasi"
          aria-label="Lock Garasi"
        >
          <Lock className="size-4" />
        </button>
      </div>

      <nav className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-1 lg:flex-col lg:overflow-y-auto lg:pb-0">
        {hubUrl && (
          <a href={hubUrl} className={`${item(false)} shrink-0 lg:shrink`}>
            <House className="size-4" /> Dashboard
          </a>
        )}
        <button className={`${item(current === null)} shrink-0 lg:shrink`} onClick={() => onSelect(null)}>
          <LayoutGrid className="size-4" /> Overview
        </button>
        <button className={`${item(current === TRANSACTIONS)} shrink-0 lg:shrink`} onClick={() => onSelect(TRANSACTIONS)}>
          <Receipt className="size-4" /> <span className="flex-1">Transactions</span>
          <span className={`hidden font-mono text-xs lg:block ${current === TRANSACTIONS ? 'text-muted' : 'text-paper/50'}`}>
            {data.expenses.length}
          </span>
        </button>
        <div className="hidden px-3 pt-5 pb-2 text-[11px] font-medium tracking-[0.12em] text-paper/40 uppercase lg:block">Vehicles</div>
        {data.vehicles.map((v) => {
          const s = summarize(data.expenses.filter((e) => e.vehicleId === v.id))
          const active = current === v.id
          return (
            <button key={v.id} className={`${item(active)} shrink-0 lg:shrink`} onClick={() => onSelect(v.id)}>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="truncate font-medium">{v.name}</span>
                <span className="hidden lg:block">
                  <Plate plate={v.plate} size="sm" />
                </span>
              </div>
              <span className={`hidden font-mono text-xs lg:block ${active ? 'text-muted' : 'text-paper/50'}`}>{formatCompact(s.total)}</span>
            </button>
          )
        })}
        <button className={`${item(false)} shrink-0 border border-dashed border-white/15 lg:mt-2 lg:shrink`} onClick={onAddVehicle}>
          <Plus className="size-4" /> Add vehicle
        </button>
        <div className="hidden px-3 pt-5 pb-2 text-[11px] font-medium tracking-[0.12em] text-paper/40 uppercase lg:block">Settings</div>
        <button className={`${item(current === SECURITY)} shrink-0 lg:shrink`} onClick={() => onSelect(SECURITY)}>
          <ShieldCheck className="size-4" /> PIN & security
        </button>
      </nav>

      <div className="hidden border-t border-white/10 p-3 lg:block">
        <div className="mb-2 flex items-center gap-2 px-2 text-[11px] text-paper/45">
          <Database className="size-3.5" />
          <span className="flex-1">Saved to local SQLite database</span>
          <span className="size-1.5 rounded-full bg-emerald-400" />
        </div>
        <div className="grid grid-cols-2 gap-1">
          <button
            className="flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs text-paper/60 hover:bg-white/5 hover:text-paper disabled:opacity-50"
            onClick={backup}
            disabled={backingUp}
            title="Download a copy of the database file"
          >
            {backingUp ? <Loader2 className="size-3.5 animate-spin" /> : <HardDriveDownload className="size-3.5" />} Backup .db
          </button>
          <button
            className="flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs text-paper/60 hover:bg-white/5 hover:text-paper disabled:opacity-50"
            onClick={exportPdf}
            disabled={exporting}
            title="Download a PDF report of all vehicles and expenses"
          >
            {exporting ? <Loader2 className="size-3.5 animate-spin" /> : <FileText className="size-3.5" />} Export PDF
          </button>
        </div>
      </div>
    </aside>
  )
}
