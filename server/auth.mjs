// PIN authentication for Garasi.
// - The PIN is never stored: only a salted scrypt hash in the `settings` table.
// - A correct PIN returns a random session token; every data API call must send it
//   (Authorization: Bearer <token>). Sessions live in memory, so restarting Garasi
//   always asks for the PIN again.
// - Wrong PINs trigger an escalating lockout that survives restarts.
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import { HttpError } from './db.mjs'

export const PIN_LENGTH = 6
export const AUTO_LOCK_CHOICES = [0, 5, 15, 30, 60]
const DEFAULT_AUTO_LOCK = 15
const MAX_SESSION_MS = 12 * 60 * 60 * 1000
const FREE_ATTEMPTS = 5

const getSetting = (db, key) => db.prepare('SELECT value FROM settings WHERE key = ?').get(key)?.value ?? null
const setSetting = (db, key, value) =>
  db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, String(value))
const delSetting = (db, key) => db.prepare('DELETE FROM settings WHERE key = ?').run(key)

function hashPin(pin) {
  const salt = randomBytes(16)
  const hash = scryptSync(pin, salt, 64)
  return `scrypt$${salt.toString('hex')}$${hash.toString('hex')}`
}

function verifyPin(pin, stored) {
  const [, saltHex, hashHex] = String(stored).split('$')
  if (!saltHex || !hashHex) return false
  const expected = Buffer.from(hashHex, 'hex')
  const actual = scryptSync(pin, Buffer.from(saltHex, 'hex'), expected.length)
  return timingSafeEqual(actual, expected)
}

function cleanPin(pin, field = 'PIN') {
  const s = typeof pin === 'string' ? pin : ''
  if (!new RegExp(`^\\d{${PIN_LENGTH}}$`).test(s)) throw new HttpError(400, `${field} must be exactly ${PIN_LENGTH} digits`)
  if (/^(\d)\1+$/.test(s)) throw new HttpError(400, `${field} can't be the same digit repeated`)
  if ('0123456789'.includes(s) || '9876543210'.includes(s)) throw new HttpError(400, `${field} can't be a simple sequence like 123456`)
  return s
}

export function createAuth(getDb) {
  const sessions = new Map() // token -> { created, lastSeen }

  const autoLockMinutes = () => {
    const raw = getSetting(getDb(), 'auto_lock_minutes')
    const v = Number(raw)
    return raw !== null && AUTO_LOCK_CHOICES.includes(v) ? v : DEFAULT_AUTO_LOCK
  }
  const pinSet = () => getSetting(getDb(), 'pin_hash') !== null

  // PINs created before the 6-digit rule can't be typed on the 6-digit pad: clear them once
  // so the next start asks for a new 6-digit PIN. Vehicles and expenses are untouched.
  let migrated = false
  function migrate() {
    if (migrated) return
    migrated = true
    const db = getDb()
    if (pinSet() && getSetting(db, 'pin_digits') !== String(PIN_LENGTH)) {
      clearPin(db)
      sessions.clear()
    }
  }
  const savePin = (db, pin) => {
    setSetting(db, 'pin_hash', hashPin(pin))
    setSetting(db, 'pin_digits', PIN_LENGTH)
    setSetting(db, 'pin_changed_at', new Date().toISOString())
  }

  function newSession() {
    const token = randomBytes(32).toString('base64url')
    const now = Date.now()
    sessions.set(token, { created: now, lastSeen: now })
    return token
  }

  function tokenFrom(req) {
    const h = req.headers?.authorization ?? ''
    return h.startsWith('Bearer ') ? h.slice(7) : null
  }

  /** Returns the token if the request has a live session (and refreshes its idle timer). */
  function check(req, { touch = true } = {}) {
    const token = tokenFrom(req)
    const s = token && sessions.get(token)
    if (!s) return null
    const now = Date.now()
    const idle = autoLockMinutes()
    if (now - s.created > MAX_SESSION_MS || (idle > 0 && now - s.lastSeen > idle * 60_000)) {
      sessions.delete(token)
      return null
    }
    if (touch) s.lastSeen = now
    return token
  }

  function requireSession(req) {
    migrate()
    const token = check(req)
    if (!token) throw new HttpError(401, 'Locked. Enter your PIN.')
    return token
  }

  function lockoutRemaining() {
    const until = Number(getSetting(getDb(), 'locked_until') ?? 0)
    return Math.max(0, Math.ceil((until - Date.now()) / 1000))
  }

  function assertPin(pin, field = 'PIN') {
    const db = getDb()
    const wait = lockoutRemaining()
    if (wait) throw Object.assign(new HttpError(429, `Too many wrong attempts. Try again in ${wait}s.`), { retryAfter: wait })
    const ok = typeof pin === 'string' && /^\d+$/.test(pin) && verifyPin(pin, getSetting(db, 'pin_hash'))
    if (ok) {
      delSetting(db, 'failed_attempts')
      delSetting(db, 'locked_until')
      return
    }
    const fails = Number(getSetting(db, 'failed_attempts') ?? 0) + 1
    setSetting(db, 'failed_attempts', fails)
    if (fails >= FREE_ATTEMPTS) {
      // 30s, 60s, 2m, 4m ... capped at 15 minutes
      const secs = Math.min(30 * 2 ** (fails - FREE_ATTEMPTS), 15 * 60)
      setSetting(db, 'locked_until', Date.now() + secs * 1000)
      throw Object.assign(new HttpError(429, `Wrong ${field}. Locked for ${secs}s.`), { retryAfter: secs })
    }
    const left = FREE_ATTEMPTS - fails
    throw new HttpError(401, `Wrong ${field}. ${left} ${left === 1 ? 'attempt' : 'attempts'} left before a timed lockout.`)
  }

  const status = (req) => ({
    pinSet: pinSet(),
    authenticated: pinSet() && !!check(req, { touch: false }),
    autoLockMinutes: autoLockMinutes(),
    lockedFor: lockoutRemaining(),
    pinLength: PIN_LENGTH,
  })

  /** Handles /api/auth/<action>. */
  async function handle(action, method, req, body) {
    migrate()
    const db = getDb()
    if (action === 'status' && method === 'GET') return status(req)

    if (action === 'setup' && method === 'POST') {
      if (pinSet()) throw new HttpError(409, 'A PIN is already set')
      savePin(db, cleanPin((await body()).pin))
      return { token: newSession(), ...status(req) }
    }
    if (action === 'login' && method === 'POST') {
      if (!pinSet()) throw new HttpError(409, 'No PIN has been set up yet')
      assertPin((await body()).pin)
      return { token: newSession() }
    }
    if (action === 'logout' && method === 'POST') {
      const t = tokenFrom(req)
      if (t) sessions.delete(t)
      return { ok: true }
    }

    // Everything below needs an unlocked session.
    const token = requireSession(req)
    if (action === 'info' && method === 'GET') {
      return {
        autoLockMinutes: autoLockMinutes(),
        pinChangedAt: getSetting(db, 'pin_changed_at'),
        activeSessions: [...sessions.keys()].filter((t) => check({ headers: { authorization: `Bearer ${t}` } }, { touch: false })).length,
      }
    }
    if (action === 'change-pin' && method === 'POST') {
      const b = await body()
      assertPin(b.currentPin, 'current PIN')
      const next = cleanPin(b.newPin, 'New PIN')
      if (next === b.currentPin) throw new HttpError(400, 'New PIN must be different from the current PIN')
      savePin(db, next)
      // Sign out every other browser/tab.
      for (const t of sessions.keys()) if (t !== token) sessions.delete(t)
      return { ok: true }
    }
    if (action === 'settings' && method === 'POST') {
      const minutes = Number((await body()).autoLockMinutes)
      if (!AUTO_LOCK_CHOICES.includes(minutes)) throw new HttpError(400, 'Invalid auto-lock time')
      setSetting(db, 'auto_lock_minutes', minutes)
      return { autoLockMinutes: minutes }
    }
    if (action === 'sign-out-others' && method === 'POST') {
      let n = 0
      for (const t of sessions.keys()) if (t !== token) sessions.delete(t), n++
      return { signedOut: n }
    }
    throw new HttpError(404, 'Not found')
  }

  return { handle, requireSession }
}

/** Used by "Reset PIN.bat": removes the PIN so the next start asks to create a new one. Data is kept. */
export function clearPin(db) {
  for (const k of ['pin_hash', 'pin_digits', 'pin_changed_at', 'failed_attempts', 'locked_until']) delSetting(db, k)
}
