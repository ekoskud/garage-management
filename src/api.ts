// Shared fetch helper for the Garasi server. Attaches the PIN session token and
// reports when the server says the session is locked or expired.
// BASE_URL is "./" in the local build, giving "./api": resolved against the page URL, so it
// follows whatever path prefix the app is served under (e.g. /garasi/api behind a proxy).
import { srv, t, type Key } from './i18n'

const API = `${import.meta.env.BASE_URL.replace(/\/$/, '')}/api`
const TOKEN_KEY = 'garasi-session'

// sessionStorage: closing the tab/browser always requires the PIN again.
export const session = {
  get: () => sessionStorage.getItem(TOKEN_KEY),
  set: (t: string) => sessionStorage.setItem(TOKEN_KEY, t),
  clear: () => sessionStorage.removeItem(TOKEN_KEY),
}

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public retryAfter?: number,
  ) {
    super(message)
  }
}

let lockedHandler: (() => void) | null = null
export const onSessionLocked = (fn: (() => void) | null) => {
  lockedHandler = fn
}

async function send(path: string, method: string, body?: unknown) {
  const token = session.get()
  const headers: Record<string, string> = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`
  let res: Response
  try {
    res = await fetch(`${API}${path}`, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined })
  } catch {
    throw new ApiError(t('err.unreachable'), 0)
  }
  // A 401 on a protected route means the session expired or was revoked.
  if (res.status === 401 && !path.startsWith('/auth/login') && !path.startsWith('/auth/change-pin')) {
    session.clear()
    lockedHandler?.()
  }
  return res
}

export async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const res = await send(path, method, body)
  const json = await res.json().catch(() => ({}))
  // Server messages stay English in the API; known ones are shown in the current language.
  if (!res.ok) throw new ApiError(json.error ? srv(json.error) : t('err.requestFailed', { status: res.status }), res.status, json.retryAfter)
  return json as T
}

/** Downloads the database backup (needs the session header, so it can't be a plain link). */
export async function downloadBackup() {
  const res = await send('/backup', 'GET')
  if (!res.ok) {
    const json = await res.json().catch(() => ({}))
    throw new ApiError(json.error ? srv(json.error) : t('err.backupFailed'), res.status)
  }
  const blob = await res.blob()
  const name = /filename="([^"]+)"/.exec(res.headers.get('Content-Disposition') ?? '')?.[1] ?? 'garage.db'
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

export const PIN_LENGTH = 6

/** Mirrors the server's PIN rules so problems show before submitting. Returns a message key (count = PIN_LENGTH). */
export function pinProblem(pin: string): Key | null {
  if (!new RegExp(`^\\d{${PIN_LENGTH}}$`).test(pin)) return 'pin.ruleLength'
  if (/^(\d)\1+$/.test(pin)) return 'pin.ruleRepeat'
  if ('0123456789'.includes(pin) || '9876543210'.includes(pin)) return 'pin.ruleSequence'
  return null
}
