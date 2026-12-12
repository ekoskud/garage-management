import { createContext, useContext } from 'react'

export interface AuthContextValue {
  lock: () => void
  autoLockMinutes: number
  setAutoLockMinutes: (m: number) => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthGate>')
  return ctx
}
