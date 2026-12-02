// NOUVEAU : gestion des emplacements de la galerie.
import { useState } from 'react'
import type { ApiGalleryPlacement, ApiMedia } from '@/api/types'
import { apiErrorMessage, apiFetch } from '@/lib/api'
import { mediaUrl } from '@/lib/media'
import {
  AdminEmpty,
  AdminLoading,
  AdminModal,
  AdminNotice,
  useAdminList,
} from './shared'

type AdminGalleryRow = {
  id: number
  mediaId: number
  placement: ApiGalleryPlacement
  sortOrder: number
  isPublished: boolean
  storagePath: string
  originalFilename: string | null
  altFr: string | null
  captionFr: string | null
}

const placements: Array<{ value: ApiGalleryPlacement; label: string }> = [
  { value: 'hero', label: 'Accueil · hero' },
  { value: 'home_preview', label: 'Accueil · aperçus' },
  { value: 'gallery', label: 'Galerie' },
  { value: 'about', label: 'À propos' },
]

type FormValues = {
  mediaId: string
  placement: ApiGalleryPlacement
  sortOrder: string
  isPublished: boolean
}

const emptyForm: FormValues = {
  mediaId: '',
  placement: 'gallery',
  sortOrder: '0',
  isPublished: true,
}

export function GalleryPanel() {
  const { items, loading, error, reload } = useAdminList<AdminGalleryRow>('/admin/gallery')
  const { items: media } = useAdminList<ApiMedia>('/admin/media')
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<AdminGalleryRow | null>(null)
  const [values, setValues] = useState<FormValues>(emptyForm)
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [failure, setFailure] = useState('')

  const startCreate = () => {
    setEditing(null)
    setValues({ ...emptyForm, mediaId: media[0] ? String(media[0].id) : '' })
    setOpen(true)
    setFailure('')
  }

  const startEdit = (row: AdminGalleryRow) => {
    setEditing(row)
    setValues({
      mediaId: String(row.mediaId),
      placement: row.placement,
      sortOrder: String(row.sortOrder),
      isPublished: row.isPublished,
    })
    setOpen(true)
    setFailure('')
  }

  const save = async (event: React.FormEvent) => {
    event.preventDefault()
    setSaving(true)
    setFailure('')
    try {
      if (editing) {
        await apiFetch<AdminGalleryRow>(`/admin/gallery/${editing.id}`, {
          method: 'PATCH',
          body: {
            placement: values.placement,
            sortOrder: Number(values.sortOrder || 0),
            isPublished: values.isPublished,
          },
        })
      } else {
        await apiFetch<AdminGalleryRow>('/admin/gallery', {
          method: 'POST',
          body: {
            mediaId: Number(values.mediaId),
            placement: values.placement,
            sortOrder: Number(values.sortOrder || 0),
            isPublished: values.isPublished,
          },
        })
      }
      setOpen(false)
      setFeedback(editing ? 'Image mise à jour.' : 'Image ajoutée à la galerie.')
      await reload()
    } catch (caught) {
      setFailure(apiErrorMessage(caught))
    } finally {
      setSaving(false)
    }
  }

  const remove = async (row: AdminGalleryRow) => {
    if (!window.confirm('Retirer cette image de la galerie ?')) return
    setFailure('')
    try {
      await apiFetch<void>(`/admin/gallery/${row.id}`, { method: 'DELETE' })
      setFeedback('Image retirée de la galerie.')
      await reload()
    } catch (caught) {
      setFailure(apiErrorMessage(caught))
    }
  }

  return (
    <section className="adminCard">
      <div className="adminCardHead">
        <div>
          <p className="eyebrow">Mise en scène</p>
          <h2>Galerie</h2>
        </div>
        <button className="button dark" type="button" onClick={startCreate} disabled={!media.length}>
          + Ajouter une image
        </button>
      </div>
      {feedback && <AdminNotice tone="success">{feedback}</AdminNotice>}
      {failure && <AdminNotice>{failure}</AdminNotice>}
      {error && <AdminNotice>{error}</AdminNotice>}
      {!media.length && (
        <AdminNotice tone="muted">
          Ajoutez d’abord un média dans la bibliothèque.
        </AdminNotice>
      )}
      {loading ? (
        <AdminLoading />
      ) : items.length === 0 ? (
        <AdminEmpty>Aucune image de galerie.</AdminEmpty>
      ) : (
        <div className="adminGalleryGrid">
          {items.map((row) => (
            <article key={row.id}>
              <img src={mediaUrl(row.storagePath)} alt={row.altFr ?? ''} />
              <div>
                <strong>{row.captionFr ?? row.originalFilename ?? `Image #${row.id}`}</strong>
                <small>
                  {placements.find((entry) => entry.value === row.placement)?.label} ·
                  ordre {row.sortOrder}
                </small>
                <span className={row.isPublished ? 'status' : 'status muted'}>
                  {row.isPublished ? 'Publiée' : 'Masquée'}
                </span>
              </div>
              <div className="adminRowActions">
                <button type="button" onClick={() => startEdit(row)}>
                  Modifier
                </button>
                <button type="button" className="danger" onClick={() => void remove(row)}>
                  Retirer
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
      {open && (
        <AdminModal
          title={editing ? 'Modifier l’image de galerie' : 'Ajouter une image'}
          onClose={() => setOpen(false)}
        >
          <form className="adminFormGrid" onSubmit={save}>
            {!editing && (
              <label className="wide">
                Média
                <select
                  required
                  value={values.mediaId}
                  onChange={(event) =>
                    setValues((current) => ({ ...current, mediaId: event.target.value }))
                  }
                >
                  <option value="" disabled>
                    Choisir un média
                  </option>
                  {media.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {entry.originalFilename ?? entry.storagePath}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              Emplacement
              <select
                value={values.placement}
                onChange={(event) =>
                  setValues((current) => ({
                    ...current,
                    placement: event.target.value as ApiGalleryPlacement,
                  }))
                }
              >
                {placements.map((entry) => (
                  <option key={entry.value} value={entry.value}>
                    {entry.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Ordre
              <input
                type="number"
                value={values.sortOrder}
                onChange={(event) =>
                  setValues((current) => ({ ...current, sortOrder: event.target.value }))
                }
              />
            </label>
            <label className="wide checkboxLabel">
              <input
                type="checkbox"
                checked={values.isPublished}
                onChange={(event) =>
                  setValues((current) => ({ ...current, isPublished: event.target.checked }))
                }
              />
              Visible sur le site
            </label>
            {failure && <AdminNotice>{failure}</AdminNotice>}
            <div className="adminFormActions">
              <button type="button" className="button ghost" onClick={() => setOpen(false)}>
                Annuler
              </button>
              <button className="button dark" disabled={saving}>
                {saving ? 'Enregistrement…' : 'Enregistrer'}
              </button>
            </div>
          </form>
        </AdminModal>
      )}
    </section>
  )
}
