import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ApiQuote, ApiQuoteListResponse, ApiQuoteStatus } from '@/api/types'
import { API_BASE, apiErrorMessage, apiFetch, getAccessToken, refreshAuthSession } from '@/lib/api'
import { mediaUrl } from '@/lib/media'
import {
  AdminEmpty,
  AdminLoading,
  AdminModal,
  AdminNotice,
  adminDate,
} from './shared'

const statusLabels: Record<ApiQuoteStatus, string> = {
  new: 'Nouvelle',
  read: 'Lue',
  quoted: 'Devis envoyé',
  won: 'Gagnée',
  lost: 'Perdue',
  archived: 'Archivée',
}

const STATUS_OPTIONS = Object.entries(statusLabels) as Array<[ApiQuoteStatus, string]>
const PAGE_SIZE = 20

function formatBytes(size: number | null): string {
  if (size === null || size <= 0) return '—'
  if (size < 1024) return `${size} o`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} Ko`
  return `${(size / (1024 * 1024)).toFixed(1)} Mo`
}

function isImage(mimeType: string): boolean {
  return mimeType.startsWith('image/')
}

function buildMailto(quote: ApiQuote): string {
  const subject = encodeURIComponent(`Votre demande ${quote.reference} - i.fleur`)
  const body = encodeURIComponent(
    `Bonjour ${quote.customerName},\n\nNous revenons vers vous concernant votre demande ${quote.reference}.\n\nBien cordialement,\nL'atelier i.fleur`,
  )
  return `mailto:${quote.email}?subject=${subject}&body=${body}`
}

function buildWhatsApp(phone: string): string {
  const digits = phone.replace(/[^\d]/g, '')
  return `https://wa.me/${digits}`
}

function parseServiceLine(line: string): { label: string; meta: string } {
  const parts = line.split(' — ')
  if (parts.length >= 2) return { label: parts[0], meta: parts.slice(1).join(' — ') }
  return { label: line, meta: '' }
}

async function downloadQuoteExport(status: string, search: string) {
  const params = new URLSearchParams()
  if (status && status !== 'all' && status !== 'active') params.set('status', status)
  if (search.trim()) params.set('search', search.trim())
  const run = async (afterRefresh: boolean): Promise<void> => {
    const headers = new Headers()
    const token = getAccessToken()
    if (token) headers.set('Authorization', `Bearer ${token}`)
    const response = await fetch(`${API_BASE}/admin/quotes/export?${params.toString()}`, { headers })
    if (response.status === 401 && !afterRefresh) {
      const session = await refreshAuthSession()
      if (session) return run(true)
    }
    if (!response.ok) throw new Error(`Export impossible (${response.status})`)
    const blob = await response.blob()
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `devis-${new Date().toISOString().slice(0, 10)}.csv`
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  }
  return run(false)
}

export function QuotesPanel() {
  const [items, setItems] = useState<ApiQuote[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | ApiQuoteStatus>('active')
  const [search, setSearch] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [page, setPage] = useState(0)

  const [detailId, setDetailId] = useState<number | null>(null)
  const [detail, setDetail] = useState<ApiQuote | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [status, setStatus] = useState<ApiQuoteStatus>('new')
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [failure, setFailure] = useState('')
  const [exporting, setExporting] = useState(false)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setPage(0)
      setSearch(searchInput)
    }, 350)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const params = new URLSearchParams()
      if (statusFilter !== 'all' && statusFilter !== 'active') params.set('status', statusFilter)
      if (statusFilter === 'active') params.set('excludeArchived', 'true')
      if (search.trim()) params.set('search', search.trim())
      params.set('limit', String(PAGE_SIZE))
      params.set('offset', String(page * PAGE_SIZE))
      const data = await apiFetch<ApiQuoteListResponse | ApiQuote[]>(`/admin/quotes?${params.toString()}`)
      if (Array.isArray(data)) {
        const filtered = statusFilter === 'active' ? data.filter((q) => q.status !== 'archived') : data
        setItems(filtered)
        setTotal(filtered.length)
      } else {
        setItems(data.items)
        setTotal(data.total)
      }
    } catch (caught) {
      setError(apiErrorMessage(caught))
      setItems([])
      setTotal(0)
    } finally {
      setLoading(false)
    }
  }, [page, search, statusFilter])

  useEffect(() => {
    void load()
  }, [load])

  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const canPrev = page > 0
  const canNext = page + 1 < pageCount

  const openQuote = async (id: number) => {
    setDetailId(id)
    setDetail(null)
    setDetailLoading(true)
    setFailure('')
    try {
      let quote = await apiFetch<ApiQuote>(`/admin/quotes/${id}`)
      // NOUVEAU : passage automatique en "lue" à l'ouverture.
      if (quote.status === 'new') {
        try {
          quote = await apiFetch<ApiQuote>(`/admin/quotes/${id}`, {
            method: 'PATCH',
            body: { status: 'read' },
          })
          void load()
        } catch {
          // lecture seule: on garde le devis même si le marquage échoue
        }
      }
      setDetail(quote)
      setStatus(quote.status)
      setNote(quote.adminNote ?? '')
    } catch (caught) {
      setFailure(apiErrorMessage(caught))
    } finally {
      setDetailLoading(false)
    }
  }

  const close = () => {
    setDetailId(null)
    setDetail(null)
    setFailure('')
    setDetailLoading(false)
  }

  const save = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!detail) return
    setSaving(true)
    setFailure('')
    setFeedback('')
    try {
      const quote = await apiFetch<ApiQuote>(`/admin/quotes/${detail.id}`, {
        method: 'PATCH',
        body: { status, adminNote: note || null },
      })
      setDetail(quote)
      setFeedback('Devis mis à jour.')
      await load()
    } catch (caught) {
      setFailure(apiErrorMessage(caught))
    } finally {
      setSaving(false)
    }
  }

  const quickStatus = async (quote: ApiQuote, next: ApiQuoteStatus) => {
    if (next === quote.status) return
    setFailure('')
    setFeedback('')
    try {
      await apiFetch<ApiQuote>(`/admin/quotes/${quote.id}`, {
        method: 'PATCH',
        body: { status: next },
      })
      setFeedback(`Devis ${quote.reference} mis à jour.`)
      await load()
    } catch (caught) {
      setFailure(apiErrorMessage(caught))
    }
  }

  const archive = async (quote: ApiQuote) => {
    if (!window.confirm(`Archiver le devis ${quote.reference} ?`)) return
    setFailure('')
    setFeedback('')
    try {
      await apiFetch<void>(`/admin/quotes/${quote.id}`, { method: 'DELETE' })
      setFeedback('Devis archivé.')
      close()
      await load()
    } catch (caught) {
      setFailure(apiErrorMessage(caught))
    }
  }

  const onExport = async () => {
    setExporting(true)
    setFailure('')
    try {
      await downloadQuoteExport(statusFilter, search)
    } catch (caught) {
      setFailure(apiErrorMessage(caught))
    } finally {
      setExporting(false)
    }
  }

  const newCount = useMemo(() => items.filter((q) => q.status === 'new').length, [items])

  return (
    <section className="adminCard">
      <div className="adminCardHead">
        <div>
          <p className="eyebrow">Demandes</p>
          <h2>Devis {newCount > 0 ? <span className="adminBadge">{newCount} nouvelle(s)</span> : null}</h2>
        </div>
        <div className="adminHeadActions">
          <button type="button" className="button ghost" onClick={() => void onExport()} disabled={exporting}>
            {exporting ? 'Export…' : 'Exporter CSV'}
          </button>
          <button type="button" className="button ghost" onClick={() => void load()}>
            Actualiser
          </button>
        </div>
      </div>
      <div className="adminFilters adminFiltersQuotes">
        <input
          placeholder="Rechercher (réf, nom, e-mail, téléphone, société, lieu, message…)"
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
        />
        <select
          value={statusFilter}
          onChange={(event) => {
            setPage(0)
            setStatusFilter(event.target.value as 'all' | 'active' | ApiQuoteStatus)
          }}
        >
          <option value="active">Non archivées</option>
          <option value="all">Tous les statuts</option>
          {STATUS_OPTIONS.map(([value, label]) => (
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
      ) : items.length === 0 ? (
        <AdminEmpty>Aucune demande de devis.</AdminEmpty>
      ) : (
        <>
          <div className="adminDataTable adminQuoteTable">
            <div className="adminDataTableHead">
              <span>Référence</span>
              <span>Client</span>
              <span>Projet</span>
              <span>Statut</span>
              <span>Actions</span>
            </div>
            {items.map((quote) => (
              <article key={quote.id} className={quote.status === 'new' ? 'isNew' : ''}>
                <span>
                  <strong>{quote.reference}</strong>
                  <small className="adminSubline">{adminDate(quote.createdAt)}</small>
                </span>
                <span>
                  {quote.customerName}
                  <small className="adminSubline">{quote.email}</small>
                </span>
                <span>
                  {quote.eventType ?? 'Projet floral'}
                  <small className="adminSubline">{quote.eventDate ?? 'Date à définir'}</small>
                </span>
                <span>
                  <select
                    className="adminStatusSelect"
                    value={quote.status}
                    aria-label={`Statut ${quote.reference}`}
                    onChange={(event) => void quickStatus(quote, event.target.value as ApiQuoteStatus)}
                  >
                    {STATUS_OPTIONS.map(([value, label]) => (
                      <option key={value} value={value}>{label}</option>
                    ))}
                  </select>
                </span>
                <span className="adminRowActions">
                  <button type="button" onClick={() => void openQuote(quote.id)}>Ouvrir</button>
                </span>
              </article>
            ))}
          </div>
          <div className="adminPagination">
            <span>{total} demande(s) · page {page + 1}/{pageCount}</span>
            <div className="adminRowActions">
              <button type="button" disabled={!canPrev} onClick={() => setPage((p) => p - 1)}>Précédent</button>
              <button type="button" disabled={!canNext} onClick={() => setPage((p) => p + 1)}>Suivant</button>
            </div>
          </div>
        </>
      )}

      {detailId !== null && (
        <AdminModal title={`Devis · ${detail?.reference ?? '…'}`} onClose={close} wide>
          {detailLoading ? (
            <AdminLoading label="Chargement du devis…" />
          ) : detail ? (
            <div className="adminDetail">
              <div className="adminDetailGrid adminQuoteDetailGrid">
                <div>
                  <small>Client</small>
                  <p>
                    <strong>{detail.customerName}</strong>
                    {detail.company ? <><br />{detail.company}</> : null}
                    <br /><a href={`mailto:${detail.email}`}>{detail.email}</a>
                    <br /><a href={`tel:${detail.phone.replace(/[^\d+]/g, '')}`}>{detail.phone}</a>
                  </p>
                  <div className="adminInlineLinks">
                    <a className="button ghost" href={buildMailto(detail)}>Répondre par e-mail</a>
                    <a className="button ghost" href={buildWhatsApp(detail.phone)} target="_blank" rel="noreferrer">WhatsApp</a>
                  </div>
                </div>
                <div>
                  <small>Projet</small>
                  <p>
                    {detail.eventType ?? 'Projet floral'}
                    <br />Date : {detail.eventDate ?? '—'}
                    <br />Lieu : {detail.location ?? '—'}
                  </p>
                </div>
                <div>
                  <small>Détails</small>
                  <p>
                    Invités : {detail.guestCount ?? '—'}
                    <br />Budget : {detail.budget ?? '—'}
                    <br />Consentement : {detail.consent ? 'Oui' : 'Non'}
                  </p>
                </div>
                <div>
                  <small>Suivi</small>
                  <p>
                    Statut : <strong>{statusLabels[detail.status]}</strong>
                    <br />Créé : {adminDate(detail.createdAt)}
                    <br />Mis à jour : {adminDate(detail.updatedAt)}
                  </p>
                </div>
              </div>

              <div>
                <small>Prestations</small>
                {detail.services.length > 0 ? (
                  <ul className="adminServiceList">
                    {detail.services.map((line, index) => {
                      const parsed = parseServiceLine(line)
                      return (
                        <li key={`${index}-${line}`}>
                          <span>{parsed.label}</span>
                          {parsed.meta ? <strong>{parsed.meta}</strong> : null}
                        </li>
                      )
                    })}
                  </ul>
                ) : (
                  <p className="adminMuted">Aucune prestation sélectionnée.</p>
                )}
              </div>

              <div>
                <small>Message</small>
                <p className="adminMessage">{detail.message}</p>
              </div>

              {detail.files.length > 0 && (
                <div>
                  <small>Pièces jointes</small>
                  <div className="adminFiles adminFilesRich">
                    {detail.files.map((file) => {
                      const url = mediaUrl(file.storagePath)
                      return (
                        <a key={file.id} href={url} target="_blank" rel="noreferrer" className="adminFileCard">
                          {isImage(file.mimeType) ? (
                            <img src={url} alt={file.originalFilename ?? 'Pièce jointe'} loading="lazy" />
                          ) : (
                            <span className="adminFileIcon">PDF</span>
                          )}
                          <span className="adminFileMeta">
                            <strong>{file.originalFilename ?? `Fichier #${file.id}`}</strong>
                            <small>{file.mimeType} · {formatBytes(file.byteSize)}</small>
                          </span>
                        </a>
                      )
                    })}
                  </div>
                </div>
              )}

              {detail.statusEvents && detail.statusEvents.length > 0 && (
                <div>
                  <small>Historique</small>
                  <ul className="adminTimeline">
                    {detail.statusEvents.map((event) => (
                      <li key={event.id}>
                        <strong>{statusLabels[event.status]}</strong>
                        <span>{adminDate(event.createdAt)}</span>
                        {event.note ? <p>{event.note}</p> : null}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <form className="adminInlineForm" onSubmit={save}>
                <h3>Suivi</h3>
                <select value={status} onChange={(event) => setStatus(event.target.value as ApiQuoteStatus)}>
                  {STATUS_OPTIONS.map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
                <textarea
                  rows={4}
                  placeholder="Note interne"
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                />
                <div className="adminFormActions">
                  <button type="button" className="button ghost danger" onClick={() => void archive(detail)}>
                    Archiver
                  </button>
                  <button className="button dark" disabled={saving}>
                    {saving ? 'Enregistrement…' : 'Enregistrer'}
                  </button>
                </div>
              </form>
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

