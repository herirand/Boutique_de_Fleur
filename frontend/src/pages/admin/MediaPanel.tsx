// NOUVEAU : bibliothèque de médias avec upload, légendes et suppression.
import { useRef, useState } from 'react'
import type { ApiMedia } from '@/api/types'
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

export function MediaPanel() {
  const { items, loading, error, reload } = useAdminList<ApiMedia>('/admin/media')
  const fileInput = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [editing, setEditing] = useState<ApiMedia | null>(null)
  const [values, setValues] = useState({ altFr: '', altEn: '', captionFr: '', captionEn: '' })
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [failure, setFailure] = useState('')

  const upload = async (file: File) => {
    setUploading(true)
    setFailure('')
    setFeedback('')
    try {
      const formData = new FormData()
      formData.append('file', file)
      await apiFetch<ApiMedia>('/admin/media/upload', {
        method: 'POST',
        body: formData,
      })
      setFeedback('Média ajouté.')
      if (fileInput.current) fileInput.current.value = ''
      await reload()
    } catch (caught) {
      setFailure(apiErrorMessage(caught))
    } finally {
      setUploading(false)
    }
  }

  const openEdit = (media: ApiMedia) => {
    setEditing(media)
    setValues({
      altFr: media.altFr ?? '',
      altEn: media.altEn ?? '',
      captionFr: media.captionFr ?? '',
      captionEn: media.captionEn ?? '',
    })
    setFailure('')
  }

  const save = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!editing) return
    setSaving(true)
    setFailure('')
    try {
      await apiFetch<ApiMedia>(`/admin/media/${editing.id}`, {
        method: 'PATCH',
        body: {
          altFr: values.altFr || null,
          altEn: values.altEn || null,
          captionFr: values.captionFr || null,
          captionEn: values.captionEn || null,
        },
      })
      setEditing(null)
      setFeedback('Média mis à jour.')
      await reload()
    } catch (caught) {
      setFailure(apiErrorMessage(caught))
    } finally {
      setSaving(false)
    }
  }

  const remove = async (media: ApiMedia) => {
    if (!window.confirm('Supprimer ce média ?')) return
    setFailure('')
    try {
      await apiFetch<void>(`/admin/media/${media.id}`, { method: 'DELETE' })
      setFeedback('Média supprimé.')
      await reload()
    } catch (caught) {
      setFailure(apiErrorMessage(caught))
    }
  }

  return (
    <section className="adminCard">
      <div className="adminCardHead">
        <div>
          <p className="eyebrow">Bibliothèque</p>
          <h2>Médias</h2>
        </div>
        <label className="button dark adminUploadButton">
          {uploading ? 'Envoi…' : '+ Ajouter une image'}
          <input
            ref={fileInput}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
            disabled={uploading}
            onChange={(event) => {
              const file = event.target.files?.[0]
              if (file) void upload(file)
            }}
          />
        </label>
      </div>
      {feedback && <AdminNotice tone="success">{feedback}</AdminNotice>}
      {failure && <AdminNotice>{failure}</AdminNotice>}
      {error && <AdminNotice>{error}</AdminNotice>}
      {loading ? (
        <AdminLoading />
      ) : items.length === 0 ? (
        <AdminEmpty>Aucun média. Ajoutez une première image.</AdminEmpty>
      ) : (
        <div className="adminMediaGrid">
          {items.map((media) => (
            <article key={media.id}>
              <img src={mediaUrl(media.storagePath)} alt={media.altFr ?? ''} />
              <div>
                <strong>{media.originalFilename ?? `Média #${media.id}`}</strong>
                <small>
                  {media.mimeType} · {adminDate(media.createdAt)}
                </small>
                {media.captionFr && <p>{media.captionFr}</p>}
              </div>
              <div className="adminRowActions">
                <button type="button" onClick={() => openEdit(media)}>
                  Modifier
                </button>
                <button type="button" className="danger" onClick={() => void remove(media)}>
                  Supprimer
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
      {editing && (
        <AdminModal title="Modifier le média" onClose={() => setEditing(null)}>
          <form className="adminFormGrid" onSubmit={save}>
            <img
              className="adminMediaPreview"
              src={mediaUrl(editing.storagePath)}
              alt={editing.altFr ?? ''}
            />
            <label>
              Texte alternatif (français)
              <input
                value={values.altFr}
                onChange={(event) =>
                  setValues((current) => ({ ...current, altFr: event.target.value }))
                }
              />
            </label>
            <label>
              Texte alternatif (anglais)
              <input
                value={values.altEn}
                onChange={(event) =>
                  setValues((current) => ({ ...current, altEn: event.target.value }))
                }
              />
            </label>
            <label className="wide">
              Légende (français)
              <input
                value={values.captionFr}
                onChange={(event) =>
                  setValues((current) => ({ ...current, captionFr: event.target.value }))
                }
              />
            </label>
            <label className="wide">
              Légende (anglais)
              <input
                value={values.captionEn}
                onChange={(event) =>
                  setValues((current) => ({ ...current, captionEn: event.target.value }))
                }
              />
            </label>
            {failure && <AdminNotice>{failure}</AdminNotice>}
            <div className="adminFormActions">
              <button type="button" className="button ghost" onClick={() => setEditing(null)}>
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
