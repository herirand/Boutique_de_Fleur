// NOUVEAU : conversion snake_case PostgreSQL vers camelCase pour l'API.
export function camelToSnake(value: string): string {
  return value.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`)
}

export function camelizeKey(key: string): string {
  return key.replace(/_([a-z0-9])/g, (_match, letter: string) => letter.toUpperCase())
}

export function camelize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(camelize)
  if (value instanceof Date) return value
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([key, child]) => [
        camelizeKey(key),
        camelize(child),
      ]),
    )
  }
  return value
}
