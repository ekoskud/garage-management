import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown, FileDown, Pencil, Search, Trash2, X } from 'lucide-react'
import { categoryColor, formatDate, formatIDR, type Expense, type Vehicle } from '../data'
import { Pagination } from './Pagination'
import { Plate } from './ui'

type SortKey = 'date' | 'amount' | 'odometer' | 'category' | 'vehicle'

export function ExpenseTable({
  title = 'Transactions',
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
  const [query, setQuery] = useState('')
  const [vehicleId, setVehicleId] = useState('')
  const [year, setYear] = useState('')
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: 'date', dir: -1 })
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  const vMap = useMemo(() => Object.fromEntries(vehicles.map((v) => [v.id, v])), [vehicles])
  const categories = useMemo(() => [...new Set(expenses.map((e) => e.category))].sort(), [expenses])
  const years = useMemo(() => [...new Set(expenses.map((e) => e.date.slice(0, 4)))].sort().reverse(), [expenses])

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    const val = (e: Expense, k: SortKey) => (k === 'vehicle' ? (vMap[e.vehicleId]?.name ?? '') : e[k])
    return expenses
      .filter((e) => !category || e.category === category)
      .filter((e) => !vehicleId || e.vehicleId === vehicleId)
      .filter((e) => !year || e.date.startsWith(year))
      .filter((e) => {
        if (!q) return true
        const v = vMap[e.vehicleId]
        return [e.description, e.category, v?.name, v?.plate].some((s) => s?.toLowerCase().includes(q))
      })
      .sort((a, b) => {
        const va = val(a, sort.key)
        const vb = val(b, sort.key)
        const c = typeof va === 'string' ? va.localeCompare(vb as string) : (va as number) - (vb as number)
        return c * sort.dir || b.date.localeCompare(a.date) || a.id.localeCompare(b.id)
      })
  }, [expenses, category, vehicleId, year, query, sort, vMap])

  // Go back to page 1 when the filters or sort change.
  useEffect(() => setPage(1), [category, vehicleId, year, query, sort, pageSize])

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
    const head = ['Date', ...(showVehicle ? ['Vehicle', 'Plate'] : []), 'Category', 'Description', 'Odometer', 'Amount (IDR)']
    const lines = rows.map((e) => {
      const v = vMap[e.vehicleId]
      return [e.date, ...(showVehicle ? [v?.name ?? '', v?.plate ?? ''] : []), e.category, e.description, e.odometer, e.amount].map(esc).join(',')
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
    <th className={`px-3 py-2.5 font-medium ${className}`} aria-sort={sort.key === k ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}>
      <button onClick={() => toggleSort(k)} className={`group/s inline-flex items-center gap-1 hover:text-ink ${sort.key === k ? 'text-ink' : ''}`}>
        {label}
        {sort.key === k ? (
          sort.dir === -1 ? <ArrowDown className="size-3" /> : <ArrowUp className="size-3" />
        ) : (
          <ArrowUpDown className="size-3 opacity-0 group-hover/s:opacity-60" />
        )}
      </button>
    </th>
  )

  const select = 'input py-1.5 pr-7 text-xs'

  return (
    <section className="overflow-hidden rounded-2xl border border-line bg-white">
      <div className="flex flex-col gap-3 px-6 pt-5 pb-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold">
            {title} <span className="ml-1 font-mono text-xs font-normal text-muted">{rows.length}</span>
          </h2>
          <div className="flex items-center gap-2">
            {actions}
            <button className="btn-secondary px-2.5 py-1.5 text-xs" onClick={exportCsv} disabled={!rows.length}>
              <FileDown className="size-3.5" /> CSV
            </button>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-48 flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
            <input
              className="input w-full py-1.5 pl-9"
              placeholder={showVehicle ? 'Search description, vehicle, plate' : 'Search description'}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          {showVehicle && (
            <select className={select} value={vehicleId} onChange={(e) => setVehicleId(e.target.value)} aria-label="Filter by vehicle">
              <option value="">All vehicles</option>
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </select>
          )}
          <select className={select} value={category ?? ''} onChange={(e) => onCategory(e.target.value || null)} aria-label="Filter by category">
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <select className={select} value={year} onChange={(e) => setYear(e.target.value)} aria-label="Filter by year">
            <option value="">All years</option>
            {years.map((y) => (
              <option key={y}>{y}</option>
            ))}
          </select>
          {hasFilters && (
            <button className="btn-ghost gap-1 px-2 py-1.5 text-xs text-muted hover:text-ink" onClick={clearFilters}>
              <X className="size-3.5" /> Clear
            </button>
          )}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className={`w-full text-sm ${showVehicle ? 'min-w-[820px]' : 'min-w-[660px]'}`}>
          <thead className="border-y border-line bg-paper/60 text-left text-xs text-muted">
            <tr>
              <SortHead k="date" label="Date" className="pl-6" />
              {showVehicle && <SortHead k="vehicle" label="Vehicle" />}
              <SortHead k="category" label="Category" />
              <th className="px-3 py-2.5 font-medium">Description</th>
              <SortHead k="odometer" label="Odometer" className="text-right" />
              <SortHead k="amount" label="Amount" className="text-right" />
              <th className="w-20 pr-6">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {visible.map((e) => {
              const v = vMap[e.vehicleId]
              return (
                <tr key={e.id} className="group border-b border-line last:border-0 hover:bg-paper/60">
                  <td className="py-3 pr-3 pl-6 font-mono text-xs whitespace-nowrap text-muted">{formatDate(e.date)}</td>
                  {showVehicle && (
                    <td className="px-3 py-3">
                      {v ? (
                        <button className="flex flex-col items-start gap-1 text-left hover:underline" onClick={() => onOpenVehicle?.(v.id)}>
                          <span className="text-sm whitespace-nowrap">{v.name}</span>
                          <Plate plate={v.plate} size="sm" />
                        </button>
                      ) : (
                        <span className="text-muted">—</span>
                      )}
                    </td>
                  )}
                  <td className="px-3 py-3 whitespace-nowrap">
                    <button
                      onClick={() => onCategory(category === e.category ? null : e.category)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-line px-2 py-0.5 text-xs hover:border-ink/40"
                      title={`Filter by ${e.category}`}
                    >
                      <span className="size-1.5 rounded-full" style={{ background: categoryColor(e.category) }} />
                      {e.category}
                    </button>
                  </td>
                  <td className="px-3 py-3">{e.description || <span className="text-muted">—</span>}</td>
                  <td className="px-3 py-3 text-right font-mono text-xs whitespace-nowrap text-muted">{e.odometer.toLocaleString('en-US')}</td>
                  <td className="px-3 py-3 text-right font-mono whitespace-nowrap">{formatIDR(e.amount)}</td>
                  <td className="py-3 pr-6 pl-2">
                    <div className="flex justify-end gap-0.5 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                      <button className="btn-ghost p-1.5" onClick={() => onEdit(e)} aria-label="Edit">
                        <Pencil className="size-3.5" />
                      </button>
                      <button className="btn-ghost p-1.5 text-danger" onClick={() => onDelete(e)} aria-label="Delete">
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              )
            })}
            {!visible.length && (
              <tr>
                <td colSpan={cols} className="px-6 py-12 text-center text-sm text-muted">
                  {expenses.length ? (
                    <>
                      No transactions match these filters.{' '}
                      <button className="font-medium text-ink underline" onClick={clearFilters}>
                        Clear filters
                      </button>
                    </>
                  ) : (
                    'No expenses yet. Add the first one.'
                  )}
                </td>
              </tr>
            )}
          </tbody>
          {visible.length > 0 && (
            <tfoot className="border-t border-line bg-paper/60 text-xs">
              {pages > 1 && (
                <tr>
                  <td colSpan={cols - 2} className="py-2.5 pl-6 text-muted">
                    This page
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono whitespace-nowrap">{formatIDR(pageTotal)}</td>
                  <td />
                </tr>
              )}
              <tr className={pages > 1 ? 'border-t border-line' : ''}>
                <td colSpan={cols - 2} className="py-3 pl-6 text-muted">
                  {hasFilters ? 'Filtered total' : 'Total'} · {rows.length} {rows.length === 1 ? 'entry' : 'entries'}
                </td>
                <td className="px-3 py-3 text-right font-mono text-sm font-semibold whitespace-nowrap">{formatIDR(filteredTotal)}</td>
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
