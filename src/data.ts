export type VehicleType = 'car' | 'motorcycle'
export type Powertrain = 'EV' | 'Diesel' | 'Gasoline' | 'Hybrid'

export interface Vehicle {
  id: string
  name: string
  plate: string
  year: number
  type: VehicleType
  powertrain: Powertrain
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
export const formatIDR = (n: number) => `Rp ${idr.format(Math.round(n))}`
export const formatCompact = (n: number) => {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n >= 10_000_000 ? 1 : 2).replace(/\.?0+$/, '')}M`
  if (n >= 1_000) return `${Math.round(n / 1_000)}K`
  return String(n)
}
export const formatKm = (n: number) => `${idr.format(n)} km`
export const formatDate = (d: string) =>
  new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
