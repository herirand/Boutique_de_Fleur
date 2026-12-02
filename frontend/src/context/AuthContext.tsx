// NOUVEAU : session administrateur avec access token mémoire et refresh persistant.
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { ApiAdmin, ApiAuthResponse } from '@/api/types'
import {
  apiFetch,
  clearSessionTokens,
  getRefreshToken,
  onSessionExpired,
  refreshAuthSession,
  setSessionTokens,
} from '@/lib/api'

type AuthContextValue = {
  admin: ApiAdmin | null
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [admin, setAdmin] = useState<ApiAdmin | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    const restore = async () => {
      console.info('[auth-debug] restore start', Boolean(getRefreshToken()))
      if (!getRefreshToken()) {
        setLoading(false)
        return
      }
      const session = await refreshAuthSession()
      console.info('[auth-debug] restore result', Boolean(session), Boolean(session?.admin), cancelled)
      if (!cancelled) {
        setAdmin(session?.admin ?? null)
        setLoading(false)
      }
    }
    void restore()

    const unsubscribe = onSessionExpired(() => {
      setAdmin(null)
      setLoading(false)
    })
    return () => {
      cancelled = true
      unsubscribe()
    }
  }, [])

  const login = async (email: string, password: string) => {
    const session = await apiFetch<ApiAuthResponse>('/auth/login', {
      method: 'POST',
      auth: false,
      body: { email, password },
    })
    setSessionTokens(session.accessToken, session.refreshToken)
    setAdmin(session.admin)
  }

  const logout = async () => {
    const token = getRefreshToken()
    try {
      if (token) {
        await apiFetch<void>('/auth/logout', {
          method: 'POST',
          body: { refreshToken: token },
        })
      }
    } catch {
      // La session locale doit être vidée même si le serveur est indisponible.
    } finally {
      clearSessionTokens()
      setAdmin(null)
    }
  }

  return (
    <AuthContext.Provider value={{ admin, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth doit être utilisé dans AuthProvider.')
  return value
}
