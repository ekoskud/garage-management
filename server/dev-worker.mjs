// Dev-only: runs the API inside a worker thread so the Vite plugin can reload
// server code (fresh module cache) whenever a file in server/ changes.
import { parentPort } from 'node:worker_threads'
import { createApiHandler } from './api.mjs'

const handle = createApiHandler()

parentPort.on('message', async ({ id, method, url, headers, body }) => {
  const req = {
    method,
    url,
    headers,
    async *[Symbol.asyncIterator]() {
      if (body?.length) yield Buffer.from(body)
    },
  }
  const out = { status: 200, headers: {}, chunks: [] }
  const res = {
    get statusCode() {
      return out.status
    },
    set statusCode(v) {
      out.status = v
    },
    setHeader: (k, v) => (out.headers[k] = v),
    end: (b) => b && out.chunks.push(Buffer.isBuffer(b) ? b : Buffer.from(b)),
  }
  let handled = true
  try {
    handled = await handle(req, res)
  } catch (e) {
    out.status = 500
    out.chunks = [Buffer.from(JSON.stringify({ error: String(e?.message ?? e) }))]
  }
  parentPort.postMessage({ id, handled, status: out.status, headers: out.headers, body: Buffer.concat(out.chunks) })
})
