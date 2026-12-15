import { getLocale } from './i18n'

export type VehicleType = 'car' | 'motorcycle'
export type Powertrain = 'EV' | 'Diesel' | 'Gasoline' | 'Hybrid'

export interface Vehicle {
  id: string
  name: string
  plate: string
  year: number
  type: VehicleType
  powertrain: Powertrain
  /** What the vehicle was bought for; null if not entered. Not part of the expense totals. */
  purchasePrice: number | null
}

export interface Expense {
  id: string
  vehicleId: string
  date: string // YYYY-MM-DD
  category: string
  description: string
  odometer: number
  amount: number
}

export interface GarageData {
  vehicles: Vehicle[]
  expenses: Expense[]
}

export const CATEGORIES = ['Service', 'Charging', 'Fuel', 'Accessories', 'Pajak/Mutasi', 'Other'] as const

export const CATEGORY_COLORS: Record<string, string> = {
  Service: '#2f5bd3',
  Charging: '#1f9d6b',
  Fuel: '#d64545',
  Accessories: '#e8902a',
  'Pajak/Mutasi': '#7a4fd1',
  Other: '#8a8780',
}

export const categoryColor = (c: string) => CATEGORY_COLORS[c] ?? CATEGORY_COLORS.Other

const idr = new Intl.NumberFormat('en-US')
// On screen, use the formatters from useMoney() in privacy.ts instead: they respect "Hide amounts".
export const formatIDR = (n: number) => `Rp ${idr.format(Math.round(n))}`
export const formatCompact = (n: number) => {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n >= 10_000_000 ? 1 : 2).replace(/\.?0+$/, '')}M`
  if (n >= 1_000) return `${Math.round(n / 1_000)}K`
  return String(n)
}
export const formatKm = (n: number) => `${idr.format(n)} km`
// Dates follow the UI language (en-US / id-ID); money and km formatting stay the same in every language.
export const formatDate = (d: string) =>
  new Date(d + 'T00:00:00').toLocaleDateString(getLocale(), { day: 'numeric', month: 'short', year: 'numeric' })
export const formatMonthYear = (d: string) =>
  new Date(d.slice(0, 7) + '-01T00:00:00').toLocaleDateString(getLocale(), { month: 'short', year: 'numeric' })
