// HTTP handler for /api/*. Works both as a Vite dev middleware and inside the
// standalone server (server.mjs), so the preview and the Windows app run the same code.
import * as store from './db.mjs'
import { createAuth } from './auth.mjs'

const json = (res, status, body) => {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(body))
}

async function readBody(req) {
  const chunks = []
  let size = 0
  for await (const c of req) {
    size += c.length
    if (size > 20 * 1024 * 1024) throw new store.HttpError(413, 'Request too large')
    chunks.push(c)
  }
  if (!chunks.length) return {}
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    throw new store.HttpError(400, 'Invalid JSON')
  }
}

/** getBuild: returns the build id of the front end being served (see server.mjs); not available on the dev server. */
export function createApiHandler(dbPath, getBuild) {
  let db
  const getDb = () => (db ??= store.openDatabase(dbPath))
  const auth = createAuth(getDb)

  /** Returns true if the request was handled. */
  return async function handle(req, res) {
    const url = new URL(req.url ?? '/', 'http://localhost')
    const at = url.pathname.indexOf('/api/')
    if (at === -1) return false
    const parts = url.pathname.slice(at + 5).split('/').filter(Boolean).map(decodeURIComponent)
    const method = req.method ?? 'GET'
    const [resource, id] = parts

    try {
      const d = getDb()
      const done = (extra = {}) => json(res, 200, { ...store.getAll(d), ...extra })

      if (resource === 'health') return json(res, 200, { ok: true }), true
      // Public: open pages compare this with their own id to offer an update.
      if (resource === 'version' && method === 'GET' && getBuild) return json(res, 200, { build: getBuild() }), true
      // Public runtime settings for the UI. HUB_URL (optional) adds a "Dashboard" link back to a hub page.
      if (resource === 'config' && method === 'GET') return json(res, 200, { hubUrl: process.env.HUB_URL || null }), true
      if (resource === 'auth') return json(res, 200, await auth.handle(id, method, req, () => readBody(req))), true

      // Every data route below requires an unlocked session.
      auth.requireSession(req)
      if (resource === 'data' && method === 'GET') return done(), true

      if (resource === 'vehicles') {
        if (method === 'POST' && !id) return done({ id: store.createVehicle(d, await readBody(req)) }), true
        if (method === 'PUT' && id) return done({ id: store.updateVehicle(d, id, await readBody(req)) }), true
        if (method === 'DELETE' && id) return store.deleteVehicle(d, id), done(), true
      }
      if (resource === 'expenses') {
        if (method === 'POST' && !id) return done({ id: store.createExpense(d, await readBody(req)) }), true
        if (method === 'PUT' && id) return done({ id: store.updateExpense(d, id, await readBody(req)) }), true
        if (method === 'DELETE' && id) return store.deleteExpense(d, id), done(), true
      }
      if (resource === 'export' && id === 'backup.json' && method === 'GET') {
        const backup = store.exportBackup(d)
        res.statusCode = 200
        res.setHeader('Content-Type', 'application/json; charset=utf-8')
        res.setHeader('Cache-Control', 'no-store')
        res.setHeader('Content-Disposition', `attachment; filename="${backup.app}-backup-${backup.exported.slice(0, 10)}.json"`)
        res.end(JSON.stringify(backup, null, 2))
        return true
      }
      if (resource === 'import' && !id && method === 'POST') return store.importBackup(d, await readBody(req)), done(), true
      json(res, 404, { error: 'Not found' })
    } catch (e) {
      const status = e instanceof store.HttpError ? e.status : 500
      if (status === 500) console.error('[garasi api]', e)
      json(res, status, { error: status === 500 ? 'Database error: ' + (e?.message ?? e) : e.message, retryAfter: e?.retryAfter })
    }
    return true
  }
}
