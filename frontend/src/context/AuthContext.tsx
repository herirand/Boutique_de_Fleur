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
  // NOUVEAU : recharge le profil admin après modification du compte.
  refreshMe: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [admin, setAdmin] = useState<ApiAdmin | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    // MODIFIÉ : suppression logs debug temporaires.
    const restore = async () => {
      if (!getRefreshToken()) {
        setLoading(false)
        return
      }
      const session = await refreshAuthSession()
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
    } finally {
      clearSessionTokens()
      setAdmin(null)
    }
  }

  // NOUVEAU : recharge /auth/me (utile après changement d'e-mail).
  const refreshMe = async () => {
    const me = await apiFetch<ApiAdmin>('/auth/me')
    setAdmin(me)
  }

  return (
    <AuthContext.Provider value={{ admin, loading, login, logout, refreshMe }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth doit être utilisé dans AuthProvider.')
  return value
}
