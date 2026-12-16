// Garasi standalone server: serves the built app from /dist and the SQLite API.
// Usage: node server/server.mjs [--open] [--port 4321]
import { createHash } from 'node:crypto'
import { createServer } from 'node:http'
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs'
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
const INDEX = join(DIST, 'index.html')
const args = process.argv.slice(2)
const argPort = args.includes('--port') ? Number(args[args.indexOf('--port') + 1]) : undefined
const START_PORT = argPort || Number(process.env.GARAGE_PORT) || 4321
const HOST = process.env.GARAGE_HOST || '127.0.0.1'

if (!existsSync(INDEX)) {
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

/**
 * index.html plus its build id: a hash of the built file, which names every hashed asset, so the id changes exactly
 * when the front end does. The page learns its own id from the meta tag and compares it with api/version.
 * Read per request, so a rebuild is picked up without a restart; while dist/ is being replaced the last one is kept.
 */
let front
function frontEnd() {
  try {
    const source = readFileSync(INDEX, 'utf8')
    if (source !== front?.source) {
      const build = createHash('sha256').update(source).digest('hex').slice(0, 10)
      front = { source, build, html: source.replace('</head>', `  <meta name="suite-build" content="${build}" />\n  </head>`) }
    }
  } catch (e) {
    if (!front) throw e
  }
  return front
}
frontEnd()

const api = createApiHandler(DEFAULT_DB_PATH, () => frontEnd().build)

function serveStatic(req, res) {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname)
  let file = normalize(join(DIST, path))
  if (!file.startsWith(DIST + sep) && file !== DIST) {
    res.statusCode = 403
    return res.end()
  }
  if (!existsSync(file) || statSync(file).isDirectory()) file = INDEX // SPA fallback
  res.setHeader('Content-Type', MIME[extname(file)] ?? 'application/octet-stream')
  res.setHeader('Cache-Control', file.includes(`${sep}assets${sep}`) ? 'public, max-age=31536000, immutable' : 'no-cache')
  if (file === INDEX) return res.end(frontEnd().html)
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
