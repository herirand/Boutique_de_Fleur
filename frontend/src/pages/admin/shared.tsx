// NOUVEAU : primitives partagées de l'administration connectée.
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { apiErrorMessage, apiFetch } from '@/lib/api'

export function useAdminList<T>(path: string) {
  const [items, setItems] = useState<T[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const reload = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const rows = await apiFetch<T[]>(path)
      setItems(rows)
    } catch (caught) {
      setError(apiErrorMessage(caught))
    } finally {
      setLoading(false)
    }
  }, [path])

  useEffect(() => {
    void reload()
  }, [reload])

  return { items, setItems, loading, error, reload }
}

export function AdminModal({
  title,
  onClose,
  children,
  wide,
}: {
  title: string
  onClose: () => void
  children: ReactNode
  wide?: boolean
}) {
  return (
    <div className="adminModalBackdrop" role="presentation" onMouseDown={onClose}>
      <section
        className={wide ? 'adminModal wide' : 'adminModal'}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header>
          <h2>{title}</h2>
          <button type="button" className="adminIconButton" onClick={onClose} aria-label="Fermer">
            ×
          </button>
        </header>
        <div className="adminModalBody">{children}</div>
      </section>
    </div>
  )
}

export function AdminNotice({
  tone = 'error',
  children,
}: {
  tone?: 'error' | 'success' | 'muted'
  children: ReactNode
}) {
  return <p className={`adminNotice ${tone}`}>{children}</p>
}

export function AdminLoading({ label = 'Chargement…' }: { label?: string }) {
  return <AdminNotice tone="muted">{label}</AdminNotice>
}

export function AdminEmpty({ children }: { children: ReactNode }) {
  return <AdminNotice tone="muted">{children}</AdminNotice>
}

export function adminDate(value: string | null | undefined): string {
  if (!value) return '—'
  return new Intl.DateTimeFormat('fr-FR', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date(value))
}

export function adminMoney(value: number | null | undefined): string {
  if (value === null || value === undefined) return 'À confirmer'
  return `${new Intl.NumberFormat('fr-FR').format(value)} Ar`
}
