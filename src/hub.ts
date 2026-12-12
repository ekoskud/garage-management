// Optional link back to a hub/dashboard page, configured on the server with HUB_URL.
import { useEffect, useState } from 'react'
import { api } from './api'

let hubUrl: Promise<string | null> | null = null

/** Returns the hub URL, or null when HUB_URL is unset (or the server can't be reached). */
export function useHubUrl() {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    let alive = true
    hubUrl ??= api<{ hubUrl: string | null }>('/config').then(
      (c) => c.hubUrl ?? null,
      () => null,
    )
    hubUrl.then((u) => alive && setUrl(u))
    return () => {
      alive = false
    }
  }, [])
  return url
}
