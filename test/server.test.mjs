// Smoke test for the production server: starts server/server.mjs on the built app (dist/)
// against a throwaway database and checks the public endpoints. Run `npm run build:local` first.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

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
