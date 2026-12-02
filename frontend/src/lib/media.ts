// NOUVEAU : résolution des médias servis par l'API.
const configuredBase = (import.meta.env.VITE_API_URL as string | undefined)?.trim()

export function mediaUrl(path: string | null | undefined): string {
  if (!path) return ''
  if (/^https?:\/\//i.test(path) || path.startsWith('data:')) return path
  if (configuredBase && /^https?:\/\//i.test(configuredBase)) {
    try {
      const origin = new URL(configuredBase).origin
      return `${origin}${path.startsWith('/') ? path : `/${path}`}`
    } catch {
      return path
    }
  }
  return path.startsWith('/') ? path : `/${path}`
}
