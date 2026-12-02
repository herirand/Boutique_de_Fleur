// NOUVEAU : suivi des demandes de devis et pièces jointes.
import { useMemo, useState } from 'react'
import type { ApiQuote, ApiQuoteStatus } from '@/api/types'
import { apiErrorMessage, apiFetch } from '@/lib/api'
import { mediaUrl } from '@/lib/media'
import {
  AdminEmpty,
  AdminLoading,
  AdminModal,
  AdminNotice,
  adminDate,
  useAdminList,
} from './shared'

const statusLabels: Record<ApiQuoteStatus, string> = {
  new: 'Nouvelle',
  read: 'Lue',
  quoted: 'Devis envoyé',
  won: 'Gagnée',
  lost: 'Perdue',
  archived: 'Archivée',
}

export function QuotesPanel() {
  const { items, loading, error, reload } = useAdminList<ApiQuote>('/admin/quotes')
  const [statusFilter, setStatusFilter] = useState<'all' | ApiQuoteStatus>('all')
  const [search, setSearch] = useState('')
  const [detailId, setDetailId] = useState<number | null>(null)
  const [detail, setDetail] = useState<ApiQuote | null>(null)
  const [status, setStatus] = useState<ApiQuoteStatus>('new')
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [failure, setFailure] = useState('')

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return items.filter((quote) => {
      if (statusFilter !== 'all' && quote.status !== statusFilter) return false
      if (!term) return true
      return [quote.reference, quote.customerName, quote.email, quote.phone]
        .join(' ')
        .toLowerCase()
        .includes(term)
    })
  }, [items, search, statusFilter])

  const openQuote = async (id: number) => {
    setDetailId(id)
    setDetail(items.find((quote) => quote.id === id) ?? null)
    setFailure('')
    try {
      const quote = await apiFetch<ApiQuote>(`/admin/quotes/${id}`)
      setDetail(quote)
      setStatus(quote.status)
      setNote(quote.adminNote ?? '')
    } catch (caught) {
      setFailure(apiErrorMessage(caught))
    }
  }

  const close = () => {
    setDetailId(null)
    setDetail(null)
    setFeedback('')
    setFailure('')
  }

  const save = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!detail) return
    setSaving(true)
    setFailure('')
    try {
      const quote = await apiFetch<ApiQuote>(`/admin/quotes/${detail.id}`, {
        method: 'PATCH',
        body: { status, adminNote: note || null },
      })
      setDetail(quote)
      setFeedback('Devis mis à jour.')
      await reload()
    } catch (caught) {
      setFailure(apiErrorMessage(caught))
    } finally {
      setSaving(false)
    }
  }

  const archive = async (quote: ApiQuote) => {
    if (!window.confirm(`Archiver le devis ${quote.reference} ?`)) return
    setFailure('')
    try {
      await apiFetch<void>(`/admin/quotes/${quote.id}`, { method: 'DELETE' })
      setFeedback('Devis archivé.')
      await reload()
      close()
    } catch (caught) {
      setFailure(apiErrorMessage(caught))
    }
  }

  return (
    <section className="adminCard">
      <div className="adminCardHead">
        <div>
          <p className="eyebrow">Demandes</p>
          <h2>Devis</h2>
        </div>
      </div>
      <div className="adminFilters">
        <input
          placeholder="Rechercher une référence, un nom…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <select
          value={statusFilter}
          onChange={(event) =>
            setStatusFilter(event.target.value as 'all' | ApiQuoteStatus)
          }
        >
          <option value="all">Tous les statuts</option>
          {Object.entries(statusLabels).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>
      {feedback && <AdminNotice tone="success">{feedback}</AdminNotice>}
      {failure && <AdminNotice>{failure}</AdminNotice>}
      {error && <AdminNotice>{error}</AdminNotice>}
      {loading ? (
        <AdminLoading />
      ) : filtered.length === 0 ? (
        <AdminEmpty>Aucune demande de devis.</AdminEmpty>
      ) : (
        <div className="adminDataTable">
          <div className="adminDataTableHead">
            <span>Référence</span>
            <span>Client</span>
            <span>Projet</span>
            <span>Statut</span>
            <span>Actions</span>
          </div>
          {filtered.map((quote) => (
            <article key={quote.id}>
              <span>
                {quote.reference}
                <small className="adminSubline">{adminDate(quote.createdAt)}</small>
              </span>
              <span>
                {quote.customerName}
                <small className="adminSubline">{quote.email}</small>
              </span>
              <span>
                {quote.eventType ?? 'Projet floral'}
                <small className="adminSubline">
                  {quote.eventDate ?? 'Date à définir'}
                </small>
              </span>
              <span>
                <span className={quote.status === 'archived' ? 'status muted' : 'status'}>
                  {statusLabels[quote.status]}
                </span>
              </span>
              <span className="adminRowActions">
                <button type="button" onClick={() => void openQuote(quote.id)}>
                  Ouvrir
                </button>
              </span>
            </article>
          ))}
        </div>
      )}

      {detailId !== null && (
        <AdminModal title={`Devis · ${detail?.reference ?? ''}`} onClose={close} wide>
          {detail ? (
            <div className="adminDetail">
              <div className="adminDetailGrid">
                <div>
                  <small>Client</small>
                  <p>
                    {detail.customerName}
                    {detail.company ? ` · ${detail.company}` : ''}
                    <br />
                    {detail.email}
                    <br />
                    {detail.phone}
                  </p>
                </div>
                <div>
                  <small>Projet</small>
                  <p>
                    {detail.eventType ?? 'Projet floral'}
                    <br />
                    {detail.eventDate ?? 'Date à définir'}
                    <br />
                    {detail.location ?? 'Lieu à définir'}
                  </p>
                </div>
                <div>
                  <small>Détails</small>
                  <p>
                    {detail.guestCount !== null ? `${detail.guestCount} invités` : 'Invités à définir'}
                    <br />
                    {detail.budget ?? 'Budget à définir'}
                    <br />
                    {detail.services.length > 0
                      ? detail.services.join(', ')
                      : 'Prestations à définir'}
                  </p>
                </div>
                <div>
                  <small>Statut</small>
                  <p>{statusLabels[detail.status]}</p>
                </div>
              </div>
              <div>
                <small>Message</small>
                <p className="adminMessage">{detail.message}</p>
              </div>
              {detail.files.length > 0 && (
                <div>
                  <small>Pièces jointes</small>
                  <div className="adminFiles">
                    {detail.files.map((file) => (
                      <a
                        key={file.id}
                        href={mediaUrl(file.storagePath)}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {file.originalFilename ?? `Fichier #${file.id}`}
                      </a>
                    ))}
                  </div>
                </div>
              )}
              <form className="adminInlineForm" onSubmit={save}>
                <h3>Suivi</h3>
                <select
                  value={status}
                  onChange={(event) => setStatus(event.target.value as ApiQuoteStatus)}
                >
                  {Object.entries(statusLabels).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
                <textarea
                  rows={4}
                  placeholder="Note interne"
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                />
                <div className="adminFormActions">
                  <button
                    type="button"
                    className="button ghost danger"
                    onClick={() => void archive(detail)}
                  >
                    Archiver
                  </button>
                  <button className="button dark" disabled={saving}>
                    {saving ? 'Enregistrement…' : 'Enregistrer'}
                  </button>
                </div>
              </form>
              {feedback && <AdminNotice tone="success">{feedback}</AdminNotice>}
              {failure && <AdminNotice>{failure}</AdminNotice>}
            </div>
          ) : (
            <AdminEmpty>Devis introuvable.</AdminEmpty>
          )}
        </AdminModal>
      )}
    </section>
  )
}
