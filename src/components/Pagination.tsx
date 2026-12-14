import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react'
import { useT } from '../i18n'

export const PAGE_SIZES = [10, 25, 50, 100]

function pageList(page: number, pages: number): (number | '…')[] {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1)
  const out: (number | '…')[] = [1]
  const start = Math.max(2, page - 1)
  const end = Math.min(pages - 1, page + 1)
  if (start > 2) out.push('…')
  for (let i = start; i <= end; i++) out.push(i)
  if (end < pages - 1) out.push('…')
  out.push(pages)
  return out
}

export function Pagination({
  page,
  pageSize,
  total,
  onPage,
  onPageSize,
}: {
  page: number
  pageSize: number
  total: number
  onPage: (p: number) => void
  onPageSize: (s: number) => void
}) {
  const { t, rich } = useT()
  const pages = Math.max(1, Math.ceil(total / pageSize))
  const from = total ? (page - 1) * pageSize + 1 : 0
  const to = Math.min(page * pageSize, total)
  return (
    <div className="pager">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span>
          {rich('pager.showing', {
            range: (
              <b>
                {from}–{to}
              </b>
            ),
            total: <b>{total}</b>,
          })}
        </span>
        <label className="flex items-center gap-2">
          <span>{t('pager.rows')}</span>
          <select className="input" value={pageSize} onChange={(e) => onPageSize(Number(e.target.value))} aria-label={t('pager.rowsPerPage')}>
            {PAGE_SIZES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
      </div>
      <nav className="flex items-center gap-1" aria-label={t('pager.nav')}>
        <button type="button" className="pgbtn" disabled={page <= 1} onClick={() => onPage(1)} aria-label={t('pager.first')}>
          <ChevronsLeft />
        </button>
        <button type="button" className="pgbtn" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label={t('pager.prev')}>
          <ChevronLeft />
        </button>
        {pageList(page, pages).map((p, i) =>
          p === '…' ? (
            <span key={`e${i}`} className="w-5 text-center" aria-hidden="true">
              …
            </span>
          ) : (
            <button type="button" key={p} className="pgbtn" onClick={() => onPage(p)} aria-current={p === page ? 'page' : undefined} aria-label={t('pager.page', { page: p })}>
              {p}
            </button>
          ),
        )}
        <button type="button" className="pgbtn" disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label={t('pager.next')}>
          <ChevronRight />
        </button>
        <button type="button" className="pgbtn" disabled={page >= pages} onClick={() => onPage(pages)} aria-label={t('pager.last')}>
          <ChevronsRight />
        </button>
      </nav>
    </div>
  )
}
