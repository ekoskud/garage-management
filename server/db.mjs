// SQLite storage for Garasi, using Node's built-in `node:sqlite` (Node 22.13+), so
// there are no native modules to compile on Windows.
import { DatabaseSync } from 'node:sqlite'
import { mkdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
export const ROOT = join(here, '..')
export const DEFAULT_DB_PATH = process.env.GARAGE_DB || join(ROOT, 'data', 'garage.db')
const SEED = JSON.parse(readFileSync(join(here, 'seed.json'), 'utf8'))

const VEHICLE_TYPES = ['car', 'motorcycle']
const POWERTRAINS = ['EV', 'Diesel', 'Gasoline', 'Hybrid']
const APP_ID = 'garage-management'
const BACKUP_VERSION = 1

export class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

export function openDatabase(file = DEFAULT_DB_PATH) {
  mkdirSync(dirname(file), { recursive: true })
  const db = new DatabaseSync(file)
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS vehicles (
      id          TEXT PRIMARY KEY,
      name        TEXT NOT NULL,
      plate       TEXT NOT NULL,
      year        INTEGER NOT NULL,
      type        TEXT NOT NULL CHECK (type IN ('car','motorcycle')),
      powertrain  TEXT NOT NULL,
      purchase_price INTEGER CHECK (purchase_price >= 0),
      sort_order  INTEGER NOT NULL DEFAULT 0,
      created_at  TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS expenses (
      id          TEXT PRIMARY KEY,
      vehicle_id  TEXT NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
      date        TEXT NOT NULL,
      category    TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      odometer    INTEGER NOT NULL DEFAULT 0,
      amount      INTEGER NOT NULL CHECK (amount >= 0),
      created_at  TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_expenses_vehicle ON expenses(vehicle_id);
    CREATE INDEX IF NOT EXISTS idx_expenses_date ON expenses(date);
    CREATE TABLE IF NOT EXISTS settings (
      key   TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `)
  // Databases created before the purchase price existed. NULL means "not entered".
  if (!db.prepare('PRAGMA table_info(vehicles)').all().some((c) => c.name === 'purchase_price')) {
    db.exec('ALTER TABLE vehicles ADD COLUMN purchase_price INTEGER CHECK (purchase_price >= 0)')
  }
  // First run only: import the records from the old app's PDF export (server/seed.json).
  const { user_version: version } = db.prepare('PRAGMA user_version').get()
  if (version === 0) {
    replaceAll(db, SEED)
    db.exec('PRAGMA user_version = 1')
  }
  return db
}

function tx(db, fn) {
  db.exec('BEGIN')
  try {
    const r = fn()
    db.exec('COMMIT')
    return r
  } catch (e) {
    db.exec('ROLLBACK')
    throw e
  }
}

export function getAll(db) {
  const vehicles = db
    .prepare('SELECT id, name, plate, year, type, powertrain, purchase_price AS purchasePrice FROM vehicles ORDER BY sort_order, created_at')
    .all()
  const expenses = db
    .prepare(
      `SELECT id, vehicle_id AS vehicleId, date, category, description, odometer, amount
       FROM expenses ORDER BY date DESC, created_at DESC, rowid DESC`,
    )
    .all()
  return { vehicles: vehicles.map((v) => ({ ...v })), expenses: expenses.map((e) => ({ ...e })) }
}

// ---------- validation ----------

const str = (v, field, { required = true, max = 200 } = {}) => {
  if (v !== null && typeof v === 'object') throw new HttpError(400, `${field} must be text`)
  const s = typeof v === 'string' ? v.trim() : v == null ? '' : String(v).trim()
  if (required && !s) throw new HttpError(400, `${field} is required`)
  if (s.length > max) throw new HttpError(400, `${field} is too long`)
  return s
}
const int = (v, field, { min = 0, max = Number.MAX_SAFE_INTEGER } = {}) => {
  // Number() would turn null, '', true and [] into 0 or 1.
  const n = typeof v === 'number' || (typeof v === 'string' && v.trim()) ? Number(v) : NaN
  if (!Number.isFinite(n) || n < min || n > max) throw new HttpError(400, `${field} must be a number between ${min} and ${max}`)
  return Math.round(n)
}

/** YYYY-MM-DD that exists in the calendar (Date.parse alone rolls 2026-02-30 over to March). */
function isRealDate(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  const d = new Date(`${s}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s
}

function cleanVehicle(b) {
  const type = str(b.type, 'Type')
  const powertrain = str(b.powertrain, 'Powertrain')
  if (!VEHICLE_TYPES.includes(type)) throw new HttpError(400, 'Type must be car or motorcycle')
  if (!POWERTRAINS.includes(powertrain)) throw new HttpError(400, `Powertrain must be one of ${POWERTRAINS.join(', ')}`)
  return {
    name: str(b.name, 'Name', { max: 80 }),
    plate: str(b.plate, 'Plate', { max: 20 }).toUpperCase(),
    year: int(b.year, 'Year', { min: 1900, max: 2100 }),
    type,
    powertrain,
    // Optional; also missing from backups made before this field existed.
    purchasePrice: b.purchasePrice == null || b.purchasePrice === '' ? null : int(b.purchasePrice, 'Purchase price', { max: 1e13 }),
  }
}

function cleanExpense(b) {
  const date = str(b.date, 'Date', { max: 10 })
  if (!isRealDate(date)) throw new HttpError(400, 'Date must be YYYY-MM-DD')
  return {
    vehicleId: str(b.vehicleId, 'Vehicle'),
    date,
    category: str(b.category, 'Category', { max: 40 }),
    description: str(b.description, 'Description', { required: false, max: 300 }),
    odometer: int(b.odometer ?? 0, 'Odometer', { max: 10_000_000 }),
    amount: int(b.amount, 'Amount', { max: 1e13 }),
  }
}

// ---------- mutations ----------

export function createVehicle(db, body) {
  const v = cleanVehicle(body)
  const id = randomUUID()
  const { n } = db.prepare('SELECT COALESCE(MAX(sort_order), 0) + 1 AS n FROM vehicles').get()
  db.prepare('INSERT INTO vehicles (id, name, plate, year, type, powertrain, purchase_price, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(
    id, v.name, v.plate, v.year, v.type, v.powertrain, v.purchasePrice, n,
  )
  return id
}

export function updateVehicle(db, id, body) {
  const v = cleanVehicle(body)
  const r = db
    .prepare(`UPDATE vehicles SET name = ?, plate = ?, year = ?, type = ?, powertrain = ?, purchase_price = ?, updated_at = datetime('now') WHERE id = ?`)
    .run(v.name, v.plate, v.year, v.type, v.powertrain, v.purchasePrice, id)
  if (!r.changes) throw new HttpError(404, 'Vehicle not found')
  return id
}

export function deleteVehicle(db, id) {
  const r = db.prepare('DELETE FROM vehicles WHERE id = ?').run(id)
  if (!r.changes) throw new HttpError(404, 'Vehicle not found')
}

function assertVehicle(db, id) {
  if (!db.prepare('SELECT 1 FROM vehicles WHERE id = ?').get(id)) throw new HttpError(400, 'Vehicle does not exist')
}

export function createExpense(db, body) {
  const e = cleanExpense(body)
  assertVehicle(db, e.vehicleId)
  const id = randomUUID()
  db.prepare('INSERT INTO expenses (id, vehicle_id, date, category, description, odometer, amount) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
    id, e.vehicleId, e.date, e.category, e.description, e.odometer, e.amount,
  )
  return id
}

export function updateExpense(db, id, body) {
  const e = cleanExpense(body)
  assertVehicle(db, e.vehicleId)
  const r = db
    .prepare(
      `UPDATE expenses SET vehicle_id = ?, date = ?, category = ?, description = ?, odometer = ?, amount = ?, updated_at = datetime('now')
       WHERE id = ?`,
    )
    .run(e.vehicleId, e.date, e.category, e.description, e.odometer, e.amount, id)
  if (!r.changes) throw new HttpError(404, 'Expense not found')
  return id
}

export function deleteExpense(db, id) {
  const r = db.prepare('DELETE FROM expenses WHERE id = ?').run(id)
  if (!r.changes) throw new HttpError(404, 'Expense not found')
}

// ---------- backup and restore ----------

/** Everything the user entered, as one JSON document. Never includes the settings table (PIN hash, lockout). */
export function exportBackup(db) {
  return { app: APP_ID, version: BACKUP_VERSION, exported: new Date().toISOString(), data: getAll(db) }
}

export function importBackup(db, file) {
  const data = file?.data
  if (file?.app !== APP_ID || file.version !== BACKUP_VERSION || !Array.isArray(data?.vehicles) || !Array.isArray(data.expenses)) {
    throw new HttpError(400, 'This file is not a Garasi backup.')
  }
  replaceAll(db, data)
}

/** Validates each record with `clean`, saying which one failed, and rejects repeated ids. */
function cleanRecords(records, kind, clean) {
  const seen = new Set()
  return records.map((r, i) => {
    const where = `${kind} ${i + 1} in the backup`
    if (!r || typeof r !== 'object' || Array.isArray(r)) throw new HttpError(400, `${where} is not valid.`)
    try {
      const c = clean(r)
      if (seen.has(c.id)) throw new HttpError(400, 'Id is used more than once')
      seen.add(c.id)
      return c
    } catch (e) {
      if (e instanceof HttpError) e.message = `${where}: ${e.message}`
      throw e
    }
  })
}

/**
 * Replace every vehicle and expense with `data` ({ vehicles, expenses }) in one transaction.
 * Everything is validated first. List order is display order, as returned by getAll.
 */
function replaceAll(db, data) {
  const vehicles = cleanRecords(data.vehicles, 'Vehicle', (v) => ({ id: str(v.id, 'Id'), ...cleanVehicle(v) }))
  const ids = new Set(vehicles.map((v) => v.id))
  const expenses = cleanRecords(data.expenses, 'Expense', (e) => {
    const c = cleanExpense(e)
    if (!ids.has(c.vehicleId)) throw new HttpError(400, 'Vehicle does not exist')
    return { id: str(e.id, 'Id', { required: false }) || randomUUID(), ...c }
  })
  tx(db, () => {
    db.exec('DELETE FROM expenses; DELETE FROM vehicles;')
    const iv = db.prepare('INSERT INTO vehicles (id, name, plate, year, type, powertrain, purchase_price, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    vehicles.forEach((v, i) => iv.run(v.id, v.name, v.plate, v.year, v.type, v.powertrain, v.purchasePrice, i))
    const ie = db.prepare('INSERT INTO expenses (id, vehicle_id, date, category, description, odometer, amount) VALUES (?, ?, ?, ?, ?, ?, ?)')
    // Last one first: getAll shows the newest row first among expenses on the same date.
    for (const e of expenses.reverse()) ie.run(e.id, e.vehicleId, e.date, e.category, e.description, e.odometer, e.amount)
  })
}
