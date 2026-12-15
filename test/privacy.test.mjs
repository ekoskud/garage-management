// "Hide amounts": storage semantics of src/privacy.ts, and no amount left in the rendered HTML while hidden.
// The TypeScript sources are loaded through Vite with minimal browser globals.
import { test, before, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const MASK = '••••••'
let vite
let store
let onStorage
let onPageshow

before(async () => {
  globalThis.window = { addEventListener: (type, fn) => ({ storage: onStorage, pageshow: onPageshow })[type]?.push(fn) }
  globalThis.document = { documentElement: { setAttribute() {}, removeAttribute() {} } }
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) },
  })
  vite = await createServer({
    root: ROOT,
    configFile: false,
    logLevel: 'error',
    appType: 'custom',
    server: { middlewareMode: true, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  })
})

after(() => vite?.close())

beforeEach(() => {
  store = new Map()
  onStorage = []
  onPageshow = []
})

/** Loads src/privacy.ts afresh, as a page load would. */
const load = () => {
  vite.moduleGraph.invalidateAll()
  return vite.ssrLoadModule('/src/privacy.ts')
}
const isHidden = ({ useHidden }) => renderToStaticMarkup(h(() => String(useHidden()))) === 'true'
const fireStorage = (key) => onStorage.forEach((fn) => fn({ key }))

test('amounts are shown by default and nothing is written', async () => {
  assert.equal(isHidden(await load()), false)
  assert.equal(store.size, 0)
})

test('a page restored by the Back button picks up a change it missed', async () => {
  const privacy = await load()
  store.set('suite-hide', '1')
  onPageshow.forEach((fn) => fn({ persisted: true }))
  assert.equal(isHidden(privacy), true)
})

test('"bs.hide" is migrated once and left in place', async () => {
  store.set('bs.hide', '1')
  assert.equal(isHidden(await load()), true)
  assert.deepEqual(Object.fromEntries(store), { 'bs.hide': '1', 'suite-hide': '1' })

  store.set('suite-hide', '0')
  assert.equal(isHidden(await load()), false, '"suite-hide" wins once it is set')

  store = new Map([['bs.hide', 'junk']])
  assert.equal(isHidden(await load()), false)
  assert.equal(store.has('suite-hide'), false)
})

test('the setting is stored and follows other tabs', async () => {
  const privacy = await load()
  privacy.setHidden(true)
  assert.equal(store.get('suite-hide'), '1')
  assert.equal(isHidden(privacy), true)

  store.set('suite-hide', '0')
  fireStorage('suite-lang')
  assert.equal(isHidden(privacy), true, 'other keys are ignored')
  fireStorage('suite-hide')
  assert.equal(isHidden(privacy), false)

  privacy.setHidden(true)
  store.clear()
  fireStorage(null) // localStorage.clear() in another tab
  assert.equal(isHidden(privacy), false)
})

test('no amount is left in the HTML of any page while hidden', async () => {
  const privacy = await load()
  const mod = (path) => vite.ssrLoadModule(path)
  const [{ Sidebar }, { Overview, VehiclesView }, { VehicleView }, { ExpenseTable }, { AuthContext }] = await Promise.all(
    ['components/Sidebar.tsx', 'components/Overview.tsx', 'components/VehicleView.tsx', 'components/ExpenseTable.tsx', 'auth/context.ts'].map((f) => mod(`/src/${f}`)),
  )
  const vehicles = [
    { id: 'a', name: 'Civic', plate: 'B 1 XY', year: 2020, type: 'car', powertrain: 'Gasoline', purchasePrice: 250_000_000 },
    { id: 'b', name: 'Vario', plate: 'D 5 A', year: 2022, type: 'motorcycle', powertrain: 'EV', purchasePrice: null },
  ]
  const expenses = Array.from({ length: 12 }, (_, i) => ({
    id: `e${i}`,
    vehicleId: i % 3 ? 'a' : 'b',
    date: `${new Date().getFullYear()}-0${(i % 3) + 1}-11`,
    category: ['Service', 'Fuel'][i % 2],
    description: '',
    odometer: 4000,
    amount: 7_654_321,
  }))
  const data = { vehicles, expenses }
  const noop = () => {}
  const pages = {
    Sidebar: h(AuthContext.Provider, { value: { lock: noop } }, h(Sidebar, { data, current: null, onSelect: noop })),
    Overview: h(Overview, { data }),
    VehiclesView: h(VehiclesView, { data }),
    VehicleView: h(VehicleView, { vehicle: vehicles[0], allVehicles: vehicles, expenses: expenses.filter((e) => e.vehicleId === 'a') }),
    ExpenseTable: h(ExpenseTable, { expenses, vehicles, showVehicle: true, category: null }),
  }
  // Icons are dropped: their path data looks like compact amounts ("5M").
  const html = (page) => renderToStaticMarkup(page).replace(/<svg.*?<\/svg>/g, '')
  const amount = /Rp|\d+,\d{3},\d{3}(?![,\d])|\d(\.\d+)?M\b/
  for (const [name, page] of Object.entries(pages)) {
    privacy.setHidden(false)
    const shown = html(page)
    assert.match(shown, amount, `${name} shows amounts`)
    assert.ok(!shown.includes(MASK), name)
    if (name === 'VehicleView') assert.match(shown, /250,000,000/, 'the purchase price is shown')
    privacy.setHidden(true)
    const hidden = html(page)
    assert.doesNotMatch(hidden, amount, `${name} masks amounts`)
    assert.ok(hidden.includes(MASK), name)
  }
})
