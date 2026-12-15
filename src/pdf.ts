// Builds the "Vehicle Expenses" PDF report, matching the layout of the old app's export.
// Loaded on demand so jsPDF isn't part of the initial bundle. Text follows the current UI language;
// amounts keep the same number format in every language.
import { jsPDF } from 'jspdf'
import autoTable, { type RowInput } from 'jspdf-autotable'
import type { GarageData } from './data'
import { catLabel as cat, getLocale, t } from './i18n'

const num = new Intl.NumberFormat('en-US')
const money = (n: number) => num.format(Math.round(n))

const INK: [number, number, number] = [23, 23, 27]
const MUTED: [number, number, number] = [124, 121, 111]
const LINE: [number, number, number] = [228, 225, 217]
const FILL: [number, number, number] = [243, 241, 236]

export function exportGaragePdf(data: GarageData) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' })
  const margin = 48
  const width = doc.internal.pageSize.getWidth()
  const generated = new Date().toLocaleDateString(getLocale(), { day: 'numeric', month: 'long', year: 'numeric' })

  const base = {
    margin: { left: margin, right: margin, bottom: 56 },
    theme: 'plain' as const,
    styles: { font: 'helvetica', fontSize: 9, cellPadding: { top: 5, bottom: 5, left: 6, right: 6 }, textColor: INK, lineColor: LINE },
    headStyles: { fontStyle: 'bold' as const, fillColor: FILL, textColor: INK, lineWidth: { bottom: 0.75 } },
    bodyStyles: { lineWidth: { bottom: 0.5 } },
    footStyles: { fontStyle: 'bold' as const, fillColor: FILL, textColor: INK },
    showFoot: 'lastPage' as const,
  }
  const nextY = (gap = 28) => ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 0) + gap

  // Title
  doc.setFont('helvetica', 'bold').setFontSize(20).setTextColor(...INK)
  doc.text(t('pdf.title'), margin, 64)
  doc.setFont('helvetica', 'normal').setFontSize(10).setTextColor(...MUTED)
  doc.text(t('pdf.subtitle', { date: generated }), margin, 82)

  const groups = data.vehicles.map((v) => {
    const rows = data.expenses
      .filter((e) => e.vehicleId === v.id)
      .sort((a, b) => a.date.localeCompare(b.date) || a.odometer - b.odometer)
    const total = rows.reduce((s, e) => s + e.amount, 0)
    const cats: Record<string, number> = {}
    for (const e of rows) cats[cat(e.category)] = (cats[cat(e.category)] ?? 0) + e.amount
    return { v, rows, total, cats: Object.entries(cats).sort((a, b) => a[0].localeCompare(b[0])) }
  })
  const grand = groups.reduce((s, g) => s + g.total, 0)
  const count = groups.reduce((s, g) => s + g.rows.length, 0)

  // Summary table
  autoTable(doc, {
    ...base,
    startY: 104,
    head: [[t('pdf.vehicle'), t('pdf.plate'), t('pdf.year'), t('pdf.entries'), t('pdf.totalIdr')]],
    body: groups.map((g) => [g.v.name, g.v.plate, String(g.v.year), String(g.rows.length), money(g.total)]),
    foot: [[t('pdf.allVehicles'), '', '', String(count), money(grand)]],
    columnStyles: { 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' } },
    didParseCell: (c) => {
      if (c.section !== 'body' && c.column.index >= 2) c.cell.styles.halign = 'right'
    },
  })

  // One section per vehicle
  for (const g of groups) {
    let y = nextY(36)
    if (y > doc.internal.pageSize.getHeight() - 140) {
      doc.addPage()
      y = 64
    }
    doc.setFont('helvetica', 'bold').setFontSize(13).setTextColor(...INK)
    doc.text(`${g.v.name} (${g.v.plate}, ${g.v.year})`, margin, y)
    if (g.v.purchasePrice != null) {
      y += 15
      doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(...MUTED)
      doc.text(t('pdf.purchasePrice', { amount: money(g.v.purchasePrice) }), margin, y)
    }

    const body: RowInput[] = g.rows.length
      ? g.rows.map((e) => [e.date, cat(e.category), e.description, num.format(e.odometer), money(e.amount)])
      : [[{ content: t('pdf.noTx'), colSpan: 5, styles: { textColor: MUTED, halign: 'center' } }]]
    autoTable(doc, {
      ...base,
      startY: y + 10,
      head: [[t('pdf.date'), t('pdf.category'), t('pdf.description'), t('pdf.odometer'), t('pdf.amountIdr')]],
      body,
      foot: [[t('pdf.total'), '', '', String(g.rows.length), money(g.total)]],
      columnStyles: {
        0: { cellWidth: 70 },
        1: { cellWidth: 78 },
        3: { cellWidth: 62, halign: 'right' },
        4: { cellWidth: 82, halign: 'right' },
      },
      didParseCell: (c) => {
        if (c.section !== 'body' && c.column.index >= 3) c.cell.styles.halign = 'right'
      },
    })

    if (g.cats.length) {
      autoTable(doc, {
        ...base,
        startY: nextY(12),
        tableWidth: 240,
        head: [[t('pdf.category'), t('pdf.totalIdr')]],
        body: g.cats.map(([c, v]) => [c, money(v)]),
        columnStyles: { 1: { halign: 'right' } },
        didParseCell: (c) => {
          if (c.section === 'head' && c.column.index === 1) c.cell.styles.halign = 'right'
        },
      })
    }
  }

  // Page footers
  const pages = doc.getNumberOfPages()
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i)
    const h = doc.internal.pageSize.getHeight()
    doc.setDrawColor(...LINE).setLineWidth(0.5).line(margin, h - 36, width - margin, h - 36)
    doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(...MUTED)
    doc.text(t('pdf.footer'), margin, h - 22)
    doc.text(t('pdf.page', { page: i, pages }), width - margin, h - 22, { align: 'right' })
  }

  doc.save(`${t('pdf.fileName')}-${new Date().toISOString().slice(0, 10)}.pdf`)
}
