import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown, FileDown, ListFilter, Pencil, Search, Trash2, X } from 'lucide-react'
import { formatDate, type Expense, type Vehicle } from '../data'
import { ExpenseDetail, ExpenseRows, FilterSheet } from './ExpenseList'
import { Pagination } from './Pagination'
import { Plate, VehicleIcon, catStyle } from './ui'
import { useT } from '../i18n'
import { useMoney } from '../privacy'
import { usePhone } from '../phone'

type SortKey = 'date' | 'amount' | 'odometer' | 'category' | 'vehicle'
/** Rows added by each "Show more" on phones. */
const PHONE_STEP = 25

export function ExpenseTable({
  title,
  expenses,
  vehicles,
  showVehicle = false,
  category,
  onCategory,
  onEdit,
  onDelete,
  onOpenVehicle,
  csvName = 'expenses',
  actions,
}: {
  title?: string
  expenses: Expense[]
  vehicles: Vehicle[]
  showVehicle?: boolean
  category: string | null
  onCategory: (c: string | null) => void
  onEdit: (e: Expense) => void
  onDelete: (e: Expense) => void
  onOpenVehicle?: (id: string) => void
  csvName?: string
  actions?: ReactNode
}) {
  const { t, cat } = useT()
  const { formatIDR } = useMoney()
  const heading = title ?? t('nav.transactions')
  const [query, setQuery] = useState('')
  const [vehicleId, setVehicleId] = useState('')
  const [year, setYear] = useState('')
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: 'date', dir: -1 })
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const phone = usePhone()
  const [shown, setShown] = useState(PHONE_STEP)
  const [filtering, setFiltering] = useState(false)
  const [open, setOpen] = useState<Expense | null>(null)

  const vMap = useMemo(() => Object.fromEntries(vehicles.map((v) => [v.id, v])), [vehicles])
  const categories = useMemo(() => [...new Set(expenses.map((e) => e.category))].sort((a, b) => cat(a).localeCompare(cat(b))), [expenses, cat])
  const years = useMemo(() => [...new Set(expenses.map((e) => e.date.slice(0, 4)))].sort().reverse(), [expenses])

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    const val = (e: Expense, k: SortKey) => (k === 'vehicle' ? (vMap[e.vehicleId]?.name ?? '') : k === 'category' ? cat(e.category) : e[k])
    return expenses
      .filter((e) => !category || e.category === category)
      .filter((e) => !vehicleId || e.vehicleId === vehicleId)
      .filter((e) => !year || e.date.startsWith(year))
      .filter((e) => {
        if (!q) return true
        const v = vMap[e.vehicleId]
        return [e.description, e.category, cat(e.category), v?.name, v?.plate].some((s) => s?.toLowerCase().includes(q))
      })
      .sort((a, b) => {
        const va = val(a, sort.key)
        const vb = val(b, sort.key)
        const c = typeof va === 'string' ? va.localeCompare(vb as string) : (va as number) - (vb as number)
        return c * sort.dir || b.date.localeCompare(a.date) || a.id.localeCompare(b.id)
      })
  }, [expenses, category, vehicleId, year, query, sort, vMap, cat])

  // Go back to page 1 when the filters or sort change.
  useEffect(() => {
    setPage(1)
    setShown(PHONE_STEP)
  }, [category, vehicleId, year, query, sort, pageSize])

  // Keep the page in range after deletes shrink the list.
  const pages = Math.max(1, Math.ceil(rows.length / pageSize))
  const current = Math.min(page, pages)
  const visible = rows.slice((current - 1) * pageSize, current * pageSize)
  const filteredTotal = rows.reduce((t, e) => t + e.amount, 0)
  const pageTotal = visible.reduce((t, e) => t + e.amount, 0)
  const hasFilters = !!(category || vehicleId || year || query)
  const cols = showVehicle ? 7 : 6

  const clearFilters = () => {
    setQuery('')
    setVehicleId('')
    setYear('')
    onCategory(null)
  }

  const exportCsv = () => {
    const esc = (s: string | number) => `"${String(s).replace(/"/g, '""')}"`
    const head = [
      t('table.date'),
      ...(showVehicle ? [t('table.vehicle'), t('table.plate')] : []),
      t('table.category'),
      t('table.description'),
      t('table.odometer'),
      t('table.amountIdr'),
    ]
    const lines = rows.map((e) => {
      const v = vMap[e.vehicleId]
      return [e.date, ...(showVehicle ? [v?.name ?? '', v?.plate ?? ''] : []), cat(e.category), e.description, e.odometer, e.amount].map(esc).join(',')
    })
    const blob = new Blob([[head.map(esc).join(','), ...lines].join('\n')], { type: 'text/csv' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `${csvName}-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  const toggleSort = (key: SortKey) =>
    setSort((p) => (p.key === key ? { key, dir: (p.dir * -1) as 1 | -1 } : { key, dir: key === 'category' || key === 'vehicle' ? 1 : -1 }))

  const SortHead = ({ k, label, className = '' }: { k: SortKey; label: string; className?: string }) => (
    <th className={className} aria-sort={sort.key === k ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}>
      <button type="button" onClick={() => toggleSort(k)} className={`sortbtn ${sort.key === k ? 'on' : ''}`}>
        {label}
        {sort.key === k ? sort.dir === -1 ? <ArrowDown aria-hidden="true" /> : <ArrowUp aria-hidden="true" /> : <ArrowUpDown aria-hidden="true" />}
      </button>
    </th>
  )

  if (phone) {
    const sorts = (
      [
        ['date', -1, 'list.newest'],
        ['date', 1, 'list.oldest'],
        ['amount', -1, 'list.highest'],
        ['amount', 1, 'list.lowest'],
      ] as const
    ).map(([key, dir, label]) => ({ id: `${key}:${dir}`, label: t(label), sort: { key, dir } }))
    const sortId = `${sort.key}:${sort.dir}`
    const active = (category ? 1 : 0) + (year ? 1 : 0)
    return (
      <section className="txm" aria-label={heading}>
        {!showVehicle && (
          <h2 className="txm-title">
            {heading} <span className="n">{expenses.length}</span>
          </h2>
        )}
        <div className="txm-bar">
          <label className="txm-search">
            <span className="sr-only">{t('common.search')}</span>
            <Search aria-hidden="true" />
            <input type="search" enterKeyHint="search" placeholder={t('list.search')} value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
          <button type="button" className="btn ghost" onClick={() => setFiltering(true)} aria-haspopup="dialog">
            <ListFilter /> {t('list.filter')}
            {active > 0 && <span className="fcount">{active}</span>}
          </button>
        </div>
        {showVehicle && vehicles.length > 1 && (
          <div className="fchips" role="group" aria-label={t('table.filterVehicle')}>
            <button type="button" className="fchip" aria-pressed={!vehicleId} onClick={() => setVehicleId('')}>
              {t('table.allVehicles')}
            </button>
            {vehicles.map((v) => (
              <button type="button" key={v.id} className="fchip" aria-pressed={vehicleId === v.id} onClick={() => setVehicleId(v.id)}>
                <VehicleIcon type={v.type} /> {v.name}
              </button>
            ))}
          </div>
        )}
        {rows.length > 0 && (
          <p className="txm-top" aria-live="polite">
            <span>
              {hasFilters ? `${t('count.transactions', { count: rows.length })} · ` : ''}
              {sorts.find((s) => s.id === sortId)?.label}
            </span>
            <b>{formatIDR(filteredTotal)}</b>
          </p>
        )}
        <div className="panel">
          {rows.length ? (
            <ExpenseRows rows={rows.slice(0, shown)} all={rows} byMonth={sort.key === 'date'} vehicles={showVehicle && !vehicleId ? vMap : undefined} onOpen={setOpen} />
          ) : (
            <div className="flex flex-col items-center gap-4 px-6 py-14 text-center text-sm text-muted">
              {expenses.length ? t('table.noMatch') : t('table.empty')}
              {expenses.length > 0 && (
                <button type="button" className="btn ghost sm" onClick={clearFilters}>
                  {t('table.clearFilters')}
                </button>
              )}
            </div>
          )}
        </div>
        {rows.length > shown && (
          <button type="button" className="btn ghost self-center" onClick={() => setShown(shown + PHONE_STEP)}>
            {t('list.more', { count: Math.min(PHONE_STEP, rows.length - shown) })}
          </button>
        )}
        {filtering && (
          <FilterSheet
            sorts={sorts}
            sort={sortId}
            onSort={(id) => setSort(sorts.find((s) => s.id === id)!.sort)}
            categories={categories}
            category={category}
            onCategory={onCategory}
            years={years}
            year={year}
            onYear={setYear}
            count={rows.length}
            onReset={() => {
              setYear('')
              onCategory(null)
              setSort({ key: 'date', dir: -1 })
            }}
            onExport={exportCsv}
            onClose={() => setFiltering(false)}
          />
        )}
        {open && <ExpenseDetail expense={open} vehicle={vMap[open.vehicleId]} onClose={() => setOpen(null)} onEdit={onEdit} onDelete={onDelete} />}
      </section>
    )
  }

  return (
    <section className="panel overflow-hidden" aria-label={heading}>
      <div className="flex items-center justify-between gap-3 px-[22px] pt-[18px] pb-1">
        <h2 className="flex items-center gap-2">
          {heading} <span className="n">{rows.length}</span>
        </h2>
        <div className="flex items-center gap-2">
          {actions}
          <button type="button" className="btn ghost sm" onClick={exportCsv} disabled={!rows.length}>
            <FileDown /> CSV
          </button>
        </div>
      </div>
      <div className="toolbar">
        <label className="search">
          <span className="sr-only">{t('common.search')}</span>
          <Search aria-hidden="true" />
          <input
            className="input"
            type="search"
            placeholder={showVehicle ? t('table.searchAll') : t('table.searchDesc')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        {showVehicle && (
          <select className="input vehicle-filter" value={vehicleId} onChange={(e) => setVehicleId(e.target.value)} aria-label={t('table.filterVehicle')}>
            <option value="">{t('table.allVehicles')}</option>
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </select>
        )}
        <select className="input cat-filter" value={category ?? ''} onChange={(e) => onCategory(e.target.value || null)} aria-label={t('table.filterCategory')}>
          <option value="">{t('table.allCategories')}</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {cat(c)}
            </option>
          ))}
        </select>
        <select className="input" value={year} onChange={(e) => setYear(e.target.value)} aria-label={t('table.filterYear')}>
          <option value="">{t('table.allYears')}</option>
          {years.map((y) => (
            <option key={y}>{y}</option>
          ))}
        </select>
        {hasFilters && (
          <button type="button" className="btn quiet sm" onClick={clearFilters}>
            <X /> {t('common.clear')}
          </button>
        )}
      </div>

      <div className="tbl-scroll">
        <table className={`ledger-table text-sm ${showVehicle ? 'min-w-[860px]' : 'min-w-[680px]'}`}>
          <thead>
            <tr>
              <SortHead k="date" label={t('table.date')} />
              {showVehicle && <SortHead k="vehicle" label={t('table.vehicle')} />}
              <SortHead k="category" label={t('table.category')} />
              <th>{t('table.description')}</th>
              <SortHead k="odometer" label={t('table.odometer')} className="num" />
              <SortHead k="amount" label={t('table.amount')} className="num" />
              <th className="w-24">
                <span className="sr-only">{t('common.actions')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {visible.map((e) => {
              const v = vMap[e.vehicleId]
              const name = e.description || cat(e.category)
              return (
                <tr key={e.id} className="group">
                  <td className="whitespace-nowrap text-ink-2">{formatDate(e.date)}</td>
                  {showVehicle && (
                    <td>
                      {v ? (
                        <button type="button" className="flex flex-col items-start gap-1 text-left hover:underline" onClick={() => onOpenVehicle?.(v.id)}>
                          <span className="font-medium whitespace-nowrap">{v.name}</span>
                          <Plate plate={v.plate} size="sm" />
                        </button>
                      ) : (
                        <span className="text-muted">—</span>
                      )}
                    </td>
                  )}
                  <td className="whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onCategory(category === e.category ? null : e.category)}
                      className="catchip"
                      style={catStyle(e.category)}
                      title={t('table.filterBy', { name: cat(e.category) })}
                      aria-pressed={category === e.category}
                    >
                      {cat(e.category)}
                    </button>
                  </td>
                  <td className="font-medium">{e.description || <span className="font-normal text-muted">—</span>}</td>
                  <td className="num font-mono text-[11.5px] whitespace-nowrap text-muted">{e.odometer.toLocaleString('en-US')}</td>
                  <td className="num font-medium whitespace-nowrap">{formatIDR(e.amount)}</td>
                  <td className="num">
                    <div className="inline-flex justify-end gap-1.5 opacity-100 transition sm:opacity-50 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
                      <button type="button" className="iconbtn sm" onClick={() => onEdit(e)} aria-label={t('table.editAria', { name })} title={t('common.edit')}>
                        <Pencil />
                      </button>
                      <button type="button" className="iconbtn sm danger" onClick={() => onDelete(e)} aria-label={t('table.deleteAria', { name })} title={t('common.delete')}>
                        <Trash2 />
                      </button>
                    </div>
                  </td>
                </tr>
              )
            })}
            {!visible.length && (
              <tr>
                <td colSpan={cols} className="px-6! py-14! text-center text-sm text-muted">
                  {expenses.length ? (
                    <>
                      {t('table.noMatch')}{' '}
                      <button type="button" className="font-medium text-ink underline underline-offset-3" onClick={clearFilters}>
                        {t('table.clearFilters')}
                      </button>
                    </>
                  ) : (
                    t('table.empty')
                  )}
                </td>
              </tr>
            )}
          </tbody>
          {visible.length > 0 && (
            <tfoot>
              {pages > 1 && (
                <tr>
                  <td colSpan={cols - 2} className="text-muted">
                    {t('table.thisPage')}
                  </td>
                  <td className="num whitespace-nowrap">{formatIDR(pageTotal)}</td>
                  <td />
                </tr>
              )}
              <tr>
                <td colSpan={cols - 2} className="text-muted">
                  {hasFilters ? t('table.filteredTotal') : t('table.total')} · {t('count.entries', { count: rows.length })}
                </td>
                <td className="num text-sm font-semibold whitespace-nowrap">{formatIDR(filteredTotal)}</td>
                <td />
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {rows.length > 0 && <Pagination page={current} pageSize={pageSize} total={rows.length} onPage={setPage} onPageSize={setPageSize} />}
    </section>
  )
}
