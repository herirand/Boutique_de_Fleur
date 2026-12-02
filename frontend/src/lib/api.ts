// NOUVEAU : client API centralisé, tokens admin et refresh automatique.
import type { ApiAuthResponse } from '@/api/types'

const configuredBase = (import.meta.env.VITE_API_URL as string | undefined)?.trim()
export const API_BASE = (configuredBase || '/api').replace(/\/+$/, '') || '/api'

const REFRESH_STORAGE_KEY = 'ifleur.admin.refresh'
const SESSION_EVENT = 'ifleur:session-expired'

let accessToken: string | null = null
let refreshToken: string | null = readStoredRefresh()
let refreshPromise: Promise<ApiAuthResponse | null> | null = null

export class ApiError extends Error {
  status: number
  code?: string
  issues?: Array<{ path: string; message: string }>

  constructor(
    message: string,
    status: number,
    code?: string,
    issues?: Array<{ path: string; message: string }>,
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.issues = issues
  }
}

export function apiErrorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message
  if (error instanceof Error) return error.message
  return 'Une erreur inattendue est survenue.'
}

function readStoredRefresh(): string | null {
  try {
    return window.localStorage.getItem(REFRESH_STORAGE_KEY)
  } catch {
    return null
  }
}

function writeStoredRefresh(value: string | null) {
  try {
    if (value) window.localStorage.setItem(REFRESH_STORAGE_KEY, value)
    else window.localStorage.removeItem(REFRESH_STORAGE_KEY)
  } catch {
    // Le stockage peut être indisponible (navigation privée restrictive).
  }
}

export function setSessionTokens(nextAccessToken: string, nextRefreshToken: string) {
  accessToken = nextAccessToken
  refreshToken = nextRefreshToken
  writeStoredRefresh(nextRefreshToken)
}

export function clearSessionTokens() {
  accessToken = null
  refreshToken = null
  writeStoredRefresh(null)
}

export function getAccessToken(): string | null {
  return accessToken
}

export function getRefreshToken(): string | null {
  return refreshToken
}

export function apiUrl(path: string): string {
  return `${API_BASE}${path.startsWith('/') ? path : `/${path}`}`
}

async function readBody(response: Response): Promise<unknown> {
  const text = await response.text()
  if (!text) return undefined
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}

async function parseResponse<T>(response: Response): Promise<T> {
  const data = await readBody(response)
  if (!response.ok) {
    const payload = data as
      | {
          message?: string
          error?: string
          code?: string
          issues?: Array<{ path: string; message: string }>
        }
      | string
      | undefined
    const message =
      typeof payload === 'string'
        ? payload
        : payload?.message || `Erreur HTTP ${response.status}`
    throw new ApiError(
      message,
      response.status,
      typeof payload === 'string' ? undefined : payload?.code ?? payload?.error,
      typeof payload === 'string' ? undefined : payload?.issues,
    )
  }
  return data as T
}

async function performRefresh(): Promise<ApiAuthResponse | null> {
  if (!refreshToken) return null
  try {
    const response = await fetch(apiUrl('/auth/refresh'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    })
    if (!response.ok) {
      clearSessionTokens()
      window.dispatchEvent(new Event(SESSION_EVENT))
      return null
    }
    const session = (await response.json()) as ApiAuthResponse
    setSessionTokens(session.accessToken, session.refreshToken)
    return session
  } catch {
    clearSessionTokens()
    window.dispatchEvent(new Event(SESSION_EVENT))
    return null
  }
}

// NOUVEAU : rafraîchit la session admin et renvoie aussi le profil courant.
export function refreshAuthSession(): Promise<ApiAuthResponse | null> {
  if (!refreshPromise) {
    refreshPromise = performRefresh().finally(() => {
      refreshPromise = null
    })
  }
  return refreshPromise
}

export function onSessionExpired(callback: () => void): () => void {
  window.addEventListener(SESSION_EVENT, callback)
  return () => window.removeEventListener(SESSION_EVENT, callback)
}

export type ApiRequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  auth?: boolean
  headers?: HeadersInit
  signal?: AbortSignal
}

// NOUVEAU : fetch typé avec JSON/FormData et rotation du refresh token sur 401.
export async function apiFetch<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const run = async (afterRefresh: boolean): Promise<T> => {
    const headers = new Headers(options.headers)
    const authEnabled = options.auth !== false
    if (authEnabled && accessToken) {
      headers.set('Authorization', `Bearer ${accessToken}`)
    }

    const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData
    if (options.body !== undefined && !isFormData && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json')
    }

    const response = await fetch(apiUrl(path), {
      method: options.method ?? 'GET',
      headers,
      body:
        options.body === undefined
          ? undefined
          : isFormData
            ? (options.body as FormData)
            : JSON.stringify(options.body),
      signal: options.signal,
    })

    if (response.status === 401 && authEnabled && !afterRefresh) {
      const session = await refreshAuthSession()
      if (session) return run(true)
    }

    if (response.status === 204) return undefined as T
    return parseResponse<T>(response)
  }

  return run(false)
}
