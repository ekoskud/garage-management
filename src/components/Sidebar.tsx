import { useState } from 'react'
import { Car, LayoutDashboard, Lock, Plus, Receipt, SlidersHorizontal } from 'lucide-react'
import type { GarageData } from '../data'
import { summarize } from '../store'
import { downloadBackup } from '../api'
import { useAuth } from '../auth/context'
import { BrandMark, BrandName, HubLink, LangButton, PrivacyButton, ThemeButton } from './chrome'
import { t, useT } from '../i18n'
import { useMoney } from '../privacy'
import { VehicleIcon } from './ui'

export const TRANSACTIONS = '__transactions'
export const SECURITY = '__security'
export const VEHICLES = '__vehicles'

/** JSON backup download and PDF export, with busy flags (used by the Settings page). */
export function useDataActions(notify: (text: string, error?: boolean) => void) {
  const [exporting, setExporting] = useState(false)
  const [backingUp, setBackingUp] = useState(false)

  const backup = async () => {
    setBackingUp(true)
    try {
      await downloadBackup()
    } catch (e) {
      notify(t('err.backupFailedWith', { message: (e as Error).message }), true)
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
      notify(t('err.pdfFailed', { message: (e as Error).message }), true)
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
  const { t } = useT()
  const { formatCompact } = useMoney()

  return (
    <aside className="side">
      <a
        className="brand"
        href="#"
        aria-label={t('app.homeAria')}
        onClick={(e) => {
          e.preventDefault()
          onSelect(null)
        }}
      >
        <BrandMark />
        <BrandName />
      </a>

      <nav className="navlist" aria-label={t('nav.pages')}>
        <button type="button" className="nav-item" aria-current={page(current === null)} onClick={() => onSelect(null)}>
          <LayoutDashboard /> <span className="lbl">{t('nav.overview')}</span>
        </button>
        <button type="button" className="nav-item" aria-current={page(current === TRANSACTIONS)} onClick={() => onSelect(TRANSACTIONS)}>
          <Receipt /> <span className="lbl">{t('nav.transactions')}</span>
          <span className="n">{data.expenses.length}</span>
        </button>

        <div className="nav-group eyebrow">{t('nav.vehicles')}</div>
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
          <Plus /> <span className="lbl">{t('act.addVehicle')}</span>
        </button>

        <div className="nav-group eyebrow">{t('nav.settings')}</div>
        <button type="button" className="nav-item" aria-current={page(current === SECURITY)} onClick={() => onSelect(SECURITY)}>
          <SlidersHorizontal /> <span className="lbl">{t('nav.settings')}</span>
        </button>
      </nav>

      <div className="tools">
        <HubLink />
        <ThemeButton />
        <LangButton />
        <PrivacyButton />
        <button type="button" className="iconbtn" onClick={lock} title={t('lock.title')} aria-label={t('lock.aria')}>
          <Lock />
        </button>
      </div>
    </aside>
  )
}

/** Floating bottom dock for phones (below 900px). */
export function Dock({ current, onSelect }: { current: string | null; onSelect: (id: string | null) => void }) {
  const { t } = useT()
  const vehicleActive = current !== null && current !== TRANSACTIONS && current !== SECURITY
  const items = [
    { id: null, label: t('nav.overview'), Icon: LayoutDashboard, active: current === null },
    { id: TRANSACTIONS, label: t('nav.transactions'), Icon: Receipt, active: current === TRANSACTIONS },
    { id: VEHICLES, label: t('nav.vehicles'), Icon: Car, active: vehicleActive },
    { id: SECURITY, label: t('nav.settings'), Icon: SlidersHorizontal, active: current === SECURITY },
  ]
  return (
    <nav className="dock" aria-label={t('nav.pages')}>
      {items.map(({ id, label, Icon, active }) => (
        <button type="button" key={String(id)} className="dock-item" aria-current={page(active)} onClick={() => onSelect(id)}>
          <Icon />
          <span className="max-w-full truncate">{label}</span>
        </button>
      ))}
    </nav>
  )
}
