// Expenses on phones: rows grouped by month, a filter sheet and a detail sheet (ExpenseTable is the wide layout).
import { useState, type ReactNode } from 'react'
import { FileDown, Pencil, Trash2 } from 'lucide-react'
import { categoryColor, formatDate, formatKm, type Expense, type Vehicle } from '../data'
import { CategoryDot, Modal, Plate, catStyle } from './ui'
import { useT } from '../i18n'
import { useMoney } from '../privacy'

const longDate = (d: string, locale: string, o: Intl.DateTimeFormatOptions) => new Date(d + 'T00:00:00').toLocaleDateString(locale, o)

function Row({
  e,
  vehicle,
  showDay,
  byMonth,
  onOpen,
}: {
  e: Expense
  vehicle?: Vehicle
  showDay: boolean
  /** Under a month heading the small text is the weekday, otherwise the month. */
  byMonth: boolean
  onOpen: (e: Expense) => void
}) {
  const { cat, locale } = useT()
  const { formatIDR } = useMoney()
  const year = e.date.slice(0, 4)
  return (
    <li>
      <button type="button" className="txr" onClick={() => onOpen(e)}>
        <span className="txr-lead">
          {showDay ? (
            <>
              <b>{Number(e.date.slice(8))}</b>
              <small>
                {longDate(e.date, locale, byMonth ? { weekday: 'short' } : { month: 'short' })}
                {!byMonth && year !== String(new Date().getFullYear()) && ` ’${year.slice(2)}`}
              </small>
            </>
          ) : (
            <span className="sr-only">{formatDate(e.date)}</span>
          )}
        </span>
        <span className="txr-main">
          <span className="txr-l">
            <span className="txr-t">{e.description || cat(e.category)}</span>
            <span className="txr-amt">{formatIDR(e.amount)}</span>
          </span>
          <span className="txr-s">
            <i style={{ background: categoryColor(e.category) }} />
            <span className="txr-c">{cat(e.category)}</span>
            {vehicle && ` · ${vehicle.name}`}
            {e.odometer > 0 && ` · ${formatKm(e.odometer)}`}
          </span>
        </span>
      </button>
    </li>
  )
}

/** `rows` are the visible expenses; `all` (every match) is used for the month totals. */
export function ExpenseRows({
  rows,
  all = rows,
  byMonth,
  vehicles,
  onOpen,
}: {
  rows: Expense[]
  all?: Expense[]
  byMonth: boolean
  /** Pass the vehicles to name them in each row. */
  vehicles?: Record<string, Vehicle>
  onOpen: (e: Expense) => void
}) {
  const { locale } = useT()
  const { formatIDR } = useMoney()
  const row = (e: Expense, i: number, list: Expense[]) => (
    <Row key={e.id} e={e} vehicle={vehicles?.[e.vehicleId]} byMonth={byMonth} showDay={!byMonth || list[i - 1]?.date !== e.date} onOpen={onOpen} />
  )
  if (!byMonth) return <ul className="txm-rows">{rows.map(row)}</ul>
  const months = [...new Set(rows.map((e) => e.date.slice(0, 7)))]
  return months.map((m) => (
    <section key={m} className="txm-group">
      <h3 className="txm-month">
        <span>{longDate(`${m}-01`, locale, { month: 'long', year: 'numeric' })}</span>
        <span className="txm-sum">{formatIDR(all.reduce((s, e) => (e.date.startsWith(m) ? s + e.amount : s), 0))}</span>
      </h3>
      <ul className="txm-rows">{rows.filter((e) => e.date.startsWith(m)).map(row)}</ul>
    </section>
  ))
}

export function ExpenseDetail({
  expense: e,
  vehicle,
  onClose,
  onEdit,
  onDelete,
}: {
  expense: Expense
  vehicle?: Vehicle
  onClose: () => void
  onEdit: (e: Expense) => void
  onDelete: (e: Expense) => void
}) {
  const { t, cat, locale } = useT()
  const { formatIDR } = useMoney()
  const facts: [string, ReactNode][] = [
    [t('table.date'), longDate(e.date, locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })],
    ...(vehicle
      ? ([
          [
            t('table.vehicle'),
            <span className="inline-flex flex-wrap items-center justify-end gap-x-2.5 gap-y-1">
              {vehicle.name} <Plate plate={vehicle.plate} size="sm" />
            </span>,
          ],
        ] as [string, ReactNode][])
      : []),
    [
      t('table.category'),
      <span className="catchip" style={catStyle(e.category)}>
        {cat(e.category)}
      </span>,
    ],
    [t('table.odometer'), formatKm(e.odometer)],
  ]
  return (
    <Modal title={t('list.details')} onClose={onClose}>
      <p className="txd-amt">{formatIDR(e.amount)}</p>
      {e.description && <p className="txd-desc">{e.description}</p>}
      <dl className="txd-facts">
        {facts.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <div className="sheet-actions">
        <button
          type="button"
          className="btn ghost text-bad!"
          onClick={() => {
            onClose()
            onDelete(e)
          }}
        >
          <Trash2 /> {t('common.delete')}
        </button>
        <button
          type="button"
          className="btn primary"
          onClick={() => {
            onClose()
            onEdit(e)
          }}
        >
          <Pencil /> {t('common.edit')}
        </button>
      </div>
    </Modal>
  )
}

export interface SortOption {
  id: string
  label: string
}

/** Choices apply at once; the list behind the sheet and the count on the button follow. */
export function FilterSheet({
  sorts,
  sort,
  onSort,
  categories,
  category,
  onCategory,
  years,
  year,
  onYear,
  count,
  onReset,
  onExport,
  onClose,
}: {
  sorts: SortOption[]
  sort: string
  onSort: (id: string) => void
  categories: string[]
  category: string | null
  onCategory: (c: string | null) => void
  years: string[]
  year: string
  onYear: (y: string) => void
  count: number
  onReset: () => void
  onExport: () => void
  onClose: () => void
}) {
  const { t, cat } = useT()
  const group = (label: string, body: ReactNode, cls = 'fs-chips') => (
    <div role="group" aria-label={label}>
      <p className="fs-h">{label}</p>
      <div className={cls}>{body}</div>
    </div>
  )
  const chip = (key: string, on: boolean, pick: () => void, body: ReactNode) => (
    <button key={key} type="button" className="fchip" aria-pressed={on} onClick={pick}>
      {body}
    </button>
  )
  return (
    <Modal title={t('list.filterTitle')} onClose={onClose}>
      <div className="flex flex-col gap-[22px]">
        {group(t('list.sort'), sorts.map((s) => chip(s.id, s.id === sort, () => onSort(s.id), s.label)), 'fs-grid')}
        {categories.length > 1 &&
          group(
            t('table.category'),
            categories.map((c) =>
              chip(
                c,
                c === category,
                () => onCategory(c === category ? null : c),
                <>
                  <CategoryDot category={c} /> {cat(c)}
                </>,
              ),
            ),
          )}
        {years.length > 1 && group(t('form.year'), years.map((y) => chip(y, y === year, () => onYear(y === year ? '' : y), y)))}
        <button type="button" className="btn ghost self-start" onClick={onExport} disabled={!count}>
          <FileDown /> {t('list.exportCsv')}
        </button>
        <div className="sheet-actions">
          <button type="button" className="btn ghost" onClick={onReset}>
            {t('list.reset')}
          </button>
          <button type="button" className="btn primary" onClick={onClose}>
            {t('list.show', { count: t('count.transactions', { count }) })}
          </button>
        </div>
      </div>
    </Modal>
  )
}

/** Recent activity on the phone overview: the list with its detail sheet. */
export function RecentRows({
  rows,
  vehicles,
  onEdit,
  onDelete,
}: {
  rows: Expense[]
  vehicles: Record<string, Vehicle>
  onEdit: (e: Expense) => void
  onDelete: (e: Expense) => void
}) {
  const [open, setOpen] = useState<Expense | null>(null)
  return (
    <>
      <ExpenseRows rows={rows} byMonth={false} vehicles={vehicles} onOpen={setOpen} />
      {open && <ExpenseDetail expense={open} vehicle={vehicles[open.vehicleId]} onClose={() => setOpen(null)} onEdit={onEdit} onDelete={onDelete} />}
    </>
  )
}
