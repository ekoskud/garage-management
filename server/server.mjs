// Garasi standalone server: serves the built app from /dist and the SQLite API.
// Usage: node server/server.mjs [--open] [--port 4321]
import { createServer } from 'node:http'
import { createReadStream, existsSync, statSync } from 'node:fs'
import { extname, join, normalize, sep } from 'node:path'
import { exec } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const [major, minor] = process.versions.node.split('.').map(Number)
if (major < 22 || (major === 22 && minor < 13)) {
  console.error(`\n  Garasi needs Node.js 22.13 or newer (you have ${process.version}).`)
  console.error('  Download the LTS version from https://nodejs.org and run Start Garasi again.\n')
  process.exit(1)
}

const { createApiHandler } = await import('./api.mjs')
const { DEFAULT_DB_PATH } = await import('./db.mjs')

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const DIST = join(ROOT, 'dist')
const args = process.argv.slice(2)
const argPort = args.includes('--port') ? Number(args[args.indexOf('--port') + 1]) : undefined
const START_PORT = argPort || Number(process.env.GARAGE_PORT) || 4321
const HOST = process.env.GARAGE_HOST || '127.0.0.1'

if (!existsSync(join(DIST, 'index.html'))) {
  console.error('\n  The app has not been built yet. Run "npm run build:local" first (Start Garasi.bat does this for you).\n')
  process.exit(1)
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.json': 'application/json',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
}

const api = createApiHandler(DEFAULT_DB_PATH)

function serveStatic(req, res) {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname)
  let file = normalize(join(DIST, path))
  if (!file.startsWith(DIST + sep) && file !== DIST) {
    res.statusCode = 403
    return res.end()
  }
  if (!existsSync(file) || statSync(file).isDirectory()) file = join(DIST, 'index.html') // SPA fallback
  res.setHeader('Content-Type', MIME[extname(file)] ?? 'application/octet-stream')
  res.setHeader('Cache-Control', file.includes(`${sep}assets${sep}`) ? 'public, max-age=31536000, immutable' : 'no-cache')
  createReadStream(file).pipe(res)
}

const server = createServer(async (req, res) => {
  if (await api(req, res)) return
  serveStatic(req, res)
})

function openBrowser(url) {
  const cmd = process.platform === 'win32' ? `start "" "${url}"` : process.platform === 'darwin' ? `open "${url}"` : `xdg-open "${url}"`
  exec(cmd, () => {})
}

function listen(port, attempts = 10) {
  const onError = (err) => {
    server.off('listening', onListening)
    if (err.code === 'EADDRINUSE' && attempts > 0) return listen(port + 1, attempts - 1)
    console.error(err.code === 'EADDRINUSE' ? `\n  Ports ${START_PORT}-${port} are all in use. Close other programs or set GARAGE_PORT.\n` : err)
    process.exit(1)
  }
  const onListening = () => {
    server.off('error', onError)
    const url = `http://localhost:${port}`
    console.log('\n  Garasi is running')
    console.log(`  App:       ${url}`)
    console.log(`  Database:  ${DEFAULT_DB_PATH}`)
    console.log('\n  Keep this window open while you use the app. Close it (or press Ctrl+C) to stop.\n')
    if (args.includes('--open')) openBrowser(url)
  }
  server.once('error', onError)
  server.once('listening', onListening)
  server.listen(port, HOST)
}

listen(START_PORT)
