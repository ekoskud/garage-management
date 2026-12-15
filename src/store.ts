import { useCallback, useEffect, useState } from 'react'
import type { Expense, GarageData, Vehicle } from './data'
import { api, type BackupFile } from './api'

type Result = GarageData & { id?: string }

const request = (path: string, method = 'GET', body?: unknown) => api<Result>(path, method, body)

export function useGarage() {
  const [data, setData] = useState<GarageData | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    setLoadError(null)
    try {
      const { vehicles, expenses } = await request('/data')
      setData({ vehicles, expenses })
    } catch (e) {
      setLoadError((e as Error).message)
    }
  }, [])

  useEffect(() => {
    reload()
  }, [reload])

  // Every mutation returns the full, fresh dataset from the database.
  const run = useCallback(async (path: string, method: string, body?: unknown) => {
    const { vehicles, expenses, id } = await request(path, method, body)
    setData({ vehicles, expenses })
    return id
  }, [])

  return {
    data,
    loadError,
    reload,
    saveVehicle: (v: Omit<Vehicle, 'id'> & { id?: string }) =>
      v.id ? run(`/vehicles/${encodeURIComponent(v.id)}`, 'PUT', v) : run('/vehicles', 'POST', v),
    deleteVehicle: (id: string) => run(`/vehicles/${encodeURIComponent(id)}`, 'DELETE'),
    saveExpense: (e: Omit<Expense, 'id'> & { id?: string }) =>
      e.id ? run(`/expenses/${encodeURIComponent(e.id)}`, 'PUT', e) : run('/expenses', 'POST', e),
    deleteExpense: (id: string) => run(`/expenses/${encodeURIComponent(id)}`, 'DELETE'),
    restoreBackup: (file: BackupFile) => run('/import', 'POST', file),
  }
}

export function summarize(expenses: Expense[]) {
  const total = expenses.reduce((s, e) => s + e.amount, 0)
  const byCategory: Record<string, number> = {}
  for (const e of expenses) byCategory[e.category] = (byCategory[e.category] ?? 0) + e.amount
  const categories = Object.entries(byCategory).sort((a, b) => b[1] - a[1])
  const odometer = expenses.reduce((m, e) => Math.max(m, e.odometer), 0)
  const sorted = [...expenses].sort((a, b) => b.date.localeCompare(a.date))
  return { total, count: expenses.length, categories, odometer, last: sorted[0] }
}

export function monthly(expenses: Expense[]) {
  if (!expenses.length) return []
  const sums: Record<string, number> = {}
  for (const e of expenses) {
    const k = e.date.slice(0, 7)
    sums[k] = (sums[k] ?? 0) + e.amount
  }
  const keys = Object.keys(sums).sort()
  const [sy, sm] = keys[0].split('-').map(Number)
  const [ey, em] = keys[keys.length - 1].split('-').map(Number)
  const out: { key: string; total: number }[] = []
  for (let y = sy, m = sm; y < ey || (y === ey && m <= em); m === 12 ? ((m = 1), y++) : m++) {
    const k = `${y}-${String(m).padStart(2, '0')}`
    out.push({ key: k, total: sums[k] ?? 0 })
  }
  return out
}
