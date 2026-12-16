// Smoke test for the production server: starts server/server.mjs on the built app (dist/)
// against a throwaway database and checks the public endpoints,
// the session guard and backup/restore. Run `npm run build:local` first.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DatabaseSync } from 'node:sqlite'
import { getAll, openDatabase, updateVehicle } from '../server/db.mjs'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const HUB_URL = '/'
let child
let base
let dir

before(async () => {
  assert.ok(existsSync(join(ROOT, 'dist', 'index.html')), 'dist/ is missing: run "npm run build:local" first')
  dir = mkdtempSync(join(tmpdir(), 'garasi-test-'))
  const port = 20000 + Math.floor(Math.random() * 20000)
  child = spawn(process.execPath, ['--no-warnings', 'server/server.mjs', '--port', String(port)], {
    cwd: ROOT,
    env: { ...process.env, GARAGE_HOST: '127.0.0.1', GARAGE_DB: join(dir, 'garage.db'), HUB_URL },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  // The server prints its URL once listening (it moves to the next port if one is taken).
  base = await new Promise((resolve, reject) => {
    let out = ''
    const timer = setTimeout(() => reject(new Error(`server did not start:\n${out}`)), 10_000)
    const onData = (chunk) => {
      out += chunk
      const m = out.match(/App:\s+(http:\/\/localhost:\d+)/)
      if (m) {
        clearTimeout(timer)
        resolve(m[1].replace('localhost', '127.0.0.1'))
      }
    }
    child.stdout.on('data', onData)
    child.stderr.on('data', onData)
    child.on('exit', (code) => reject(new Error(`server exited with code ${code}:\n${out}`)))
  })
})

after(() => {
  child?.kill()
  if (dir) rmSync(dir, { recursive: true, force: true })
})

test('GET /api/health reports ok', async () => {
  const res = await fetch(`${base}/api/health`)
  assert.equal(res.status, 200)
  assert.deepEqual(await res.json(), { ok: true })
})

test('GET /api/config returns the hub link', async () => {
  const res = await fetch(`${base}/api/config`)
  assert.equal(res.status, 200)
  assert.equal(res.headers.get('cache-control'), 'no-store')
  assert.deepEqual(await res.json(), { hubUrl: HUB_URL })
})

test('GET /api/version matches the build id in the page, without a session', async () => {
  const source = readFileSync(join(ROOT, 'dist', 'index.html'), 'utf8')
  const build = createHash('sha256').update(source).digest('hex').slice(0, 10)
  for (const path of ['/api/version', '/garasi/api/version']) {
    const res = await fetch(base + path)
    assert.equal(res.status, 200)
    assert.equal(res.headers.get('cache-control'), 'no-store')
    assert.deepEqual(await res.json(), { build })
  }
  for (const path of ['/', '/index.html', '/some/client/route']) {
    const res = await fetch(base + path)
    assert.equal(res.headers.get('cache-control'), 'no-cache')
    const html = await res.text()
    assert.deepEqual([...html.matchAll(/<meta name="suite-build" content="([^"]*)"/g)].map((m) => m[1]), [build])
  }
})

test('API works under a path prefix', async () => {
  const res = await fetch(`${base}/garasi/api/health`)
  assert.equal(res.status, 200)
})

test('data routes require an unlocked session', async () => {
  const res = await fetch(`${base}/api/data`)
  assert.equal(res.status, 401)
})

test('serves the built app with a SPA fallback', async () => {
  for (const path of ['/', '/some/client/route']) {
    const res = await fetch(base + path)
    assert.equal(res.status, 200)
    assert.match(res.headers.get('content-type'), /text\/html/)
    assert.match(await res.text(), /<div id="root">/)
  }
})

// ---------- backup and restore ----------

const PIN = '482915'
let token

async function call(path, method = 'GET', body, auth = token) {
  const res = await fetch(`${base}/api${path}`, {
    method,
    headers: { ...(auth && { Authorization: `Bearer ${auth}` }), ...(body !== undefined && { 'Content-Type': 'application/json' }) },
    body: body === undefined || typeof body === 'string' ? body : JSON.stringify(body),
  })
  return { status: res.status, headers: res.headers, body: await res.json() }
}
const backup = async () => (await call('/export/backup.json')).body

test('backup and restore require an unlocked session', async () => {
  token = (await call('/auth/setup', 'POST', { pin: PIN })).body.token
  assert.ok(token)
  assert.equal((await call('/export/backup.json', 'GET', undefined, null)).status, 401)
  assert.equal((await call('/import', 'POST', {}, null)).status, 401)
  assert.equal((await call('/backup')).status, 404, 'the .db download is gone')
})

test('backup round trip keeps data, references and order', async () => {
  const add = async (path, body) => {
    const r = await call(path, 'POST', body)
    assert.equal(r.status, 200, r.body.error)
    return r.body.id
  }
  const civic = await add('/vehicles', { name: 'Honda Civic', plate: 'b 1234 xyz', year: 2019, type: 'car', powertrain: 'Gasoline' })
  const vario = await add('/vehicles', { name: 'Ayu\'s "Vario" 🛵', plate: 'D 5 A', year: 2022, type: 'motorcycle', powertrain: 'EV' })
  const same = { date: '2026-03-01', category: 'Service', odometer: 1000 }
  const ids = []
  for (const [i, vehicleId] of [civic, vario, civic, vario].entries()) {
    ids.push(await add('/expenses', { ...same, vehicleId, description: i === 1 ? '' : `Entry ${i}`, amount: i * 12_500 }))
  }
  await add('/expenses', { vehicleId: vario, date: '2024-02-29', category: 'Custom', description: 'Leap day', odometer: 0, amount: 1e13 })

  const res = await call('/export/backup.json')
  assert.equal(res.headers.get('cache-control'), 'no-store')
  assert.match(res.headers.get('content-disposition'), /^attachment; filename="garage-management-backup-\d{4}-\d{2}-\d{2}\.json"$/)
  const file = res.body
  assert.deepEqual(Object.keys(file), ['app', 'version', 'exported', 'data'])
  assert.equal(file.app, 'garage-management')
  assert.equal(file.version, 1)
  assert.deepEqual(Object.keys(file.data), ['vehicles', 'expenses'], 'no settings, PIN hash or sessions')
  assert.doesNotMatch(JSON.stringify(file), /scrypt|pin|token/i)
  assert.deepEqual(file.data.vehicles.map((v) => v.id), [civic, vario])
  assert.deepEqual(file.data.expenses.slice(0, 4).map((e) => e.id), ids.toReversed(), 'newest first on the same date')

  // Change everything, then restore over it.
  await call(`/vehicles/${civic}`, 'DELETE')
  await add('/vehicles', { name: 'Other', plate: 'X', year: 2000, type: 'car', powertrain: 'Diesel' })
  const restored = await call('/import', 'POST', JSON.stringify(file, null, 2))
  assert.equal(restored.status, 200, restored.body.error)
  assert.deepEqual(restored.body, file.data)
  assert.deepEqual((await backup()).data, file.data)
  assert.equal((await call('/auth/info')).status, 200, 'still signed in')
  assert.ok((await call('/auth/login', 'POST', { pin: PIN }, null)).body.token, 'same PIN')

  // New records still go to the usual place.
  const newest = await add('/expenses', { ...same, vehicleId: civic, amount: 1 })
  const last = await add('/vehicles', { name: 'Last', plate: 'Z', year: 2001, type: 'car', powertrain: 'Hybrid' })
  const { data } = await backup()
  assert.equal(data.expenses[0].id, newest)
  assert.equal(data.vehicles.at(-1).id, last)
})

test('purchase price is optional, editable, and may be missing from older backups', async () => {
  const before = await backup()
  const body = { name: 'Jazz', plate: 'B 2 C', year: 2018, type: 'car', powertrain: 'Gasoline' }
  const { id } = (await call('/vehicles', 'POST', body)).body
  const price = async () => (await backup()).data.vehicles.find((v) => v.id === id).purchasePrice
  assert.equal(await price(), null)
  await call(`/vehicles/${id}`, 'PUT', { ...body, purchasePrice: 185_000_000 })
  assert.equal(await price(), 185_000_000)

  const bad = await call(`/vehicles/${id}`, 'PUT', { ...body, purchasePrice: -1 })
  assert.equal(bad.status, 400)
  assert.equal(bad.body.error, 'Purchase price must be a number between 0 and 10000000000000')

  const file = await backup()
  assert.deepEqual((await call('/import', 'POST', file)).body, file.data, 'restored with the price')
  for (const v of file.data.vehicles) delete v.purchasePrice
  assert.equal((await call('/import', 'POST', file)).status, 200)
  assert.equal(await price(), null)
  await call('/import', 'POST', before)
})

test('a database from before the purchase price is upgraded in place', () => {
  const file = join(dir, 'old.db')
  const old = new DatabaseSync(file)
  old.exec(`
    CREATE TABLE vehicles (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, plate TEXT NOT NULL, year INTEGER NOT NULL,
      type TEXT NOT NULL CHECK (type IN ('car','motorcycle')), powertrain TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    INSERT INTO vehicles (id, name, plate, year, type, powertrain) VALUES ('a', 'Civic', 'B 1 XY', 2020, 'car', 'Gasoline');
    PRAGMA user_version = 1;
  `)
  old.close()
  const vehicle = { id: 'a', name: 'Civic', plate: 'B 1 XY', year: 2020, type: 'car', powertrain: 'Gasoline' }
  // Twice: the second start finds the column already there.
  for (const purchasePrice of [null, 250_000_000]) {
    const db = openDatabase(file)
    if (purchasePrice) updateVehicle(db, 'a', { ...vehicle, purchasePrice })
    assert.deepEqual(getAll(db).vehicles, [{ ...vehicle, purchasePrice }])
    db.close()
  }
})

test('a file that cannot be restored is rejected and changes nothing', async () => {
  const before = await backup()
  const notBackup = 'This file is not a Garasi backup.'
  const broken = (change) => {
    const f = structuredClone(before)
    change(f)
    return f
  }
  const cases = [
    [null, notBackup],
    [[], notBackup],
    ['{', 'Invalid JSON'],
    [broken((f) => (f.app = 'balance-sheet')), notBackup],
    [broken((f) => (f.version = 2)), notBackup],
    [broken((f) => (f.data = null)), notBackup],
    [broken((f) => (f.data.vehicles = {})), notBackup],
    [broken((f) => delete f.data.expenses), notBackup],
    [broken((f) => (f.data.vehicles[1] = null)), 'Vehicle 2 in the backup is not valid.'],
    [broken((f) => (f.data.expenses[2] = 'x')), 'Expense 3 in the backup is not valid.'],
    [broken((f) => delete f.data.vehicles[0].id), 'Vehicle 1 in the backup: Id is required'],
    [broken((f) => (f.data.vehicles[1].id = f.data.vehicles[0].id)), 'Vehicle 2 in the backup: Id is used more than once'],
    [broken((f) => (f.data.expenses[1].id = f.data.expenses[0].id)), 'Expense 2 in the backup: Id is used more than once'],
    [broken((f) => (f.data.vehicles[0].name = {})), 'Vehicle 1 in the backup: Name must be text'],
    [broken((f) => (f.data.vehicles[0].type = 'boat')), 'Vehicle 1 in the backup: Type must be car or motorcycle'],
    [broken((f) => (f.data.expenses[3].vehicleId = 'nope')), 'Expense 4 in the backup: Vehicle does not exist'],
    [broken((f) => (f.data.expenses[0].date = '2026-02-30')), 'Expense 1 in the backup: Date must be YYYY-MM-DD'],
    [broken((f) => (f.data.expenses[4].amount = null)), 'Expense 5 in the backup: Amount must be a number between 0 and 10000000000000'],
    [broken((f) => (f.data.expenses[4].amount = -1)), 'Expense 5 in the backup: Amount must be a number between 0 and 10000000000000'],
  ]
  for (const [file, error] of cases) {
    const res = await call('/import', 'POST', file)
    assert.equal(res.status, 400, error)
    assert.equal(res.body.error, error)
  }
  assert.deepEqual((await backup()).data, before.data)
})

test('restore accepts files up to 20 MB', async () => {
  const file = JSON.stringify(await backup())
  const MB = 1024 * 1024
  const padded = (bytes) => file + ' '.repeat(bytes - Buffer.byteLength(file))
  assert.equal((await call('/import', 'POST', padded(20 * MB))).status, 200)
  assert.equal((await call('/import', 'POST', padded(20 * MB + 1))).status, 413)
  assert.equal((await call('/import', 'POST', padded(60 * MB))).status, 413)
})
