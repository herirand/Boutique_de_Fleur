// NOUVEAU : normalisation des slugs et noms de fichiers importés.
export function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function uniqueFilename(originalName: string): string {
  const dot = originalName.lastIndexOf('.')
  const base = dot === -1 ? originalName : originalName.slice(0, dot)
  const extension = dot === -1 ? '' : originalName.slice(dot).toLowerCase()
  return `${slugify(base) || 'fichier'}${extension}`
}
