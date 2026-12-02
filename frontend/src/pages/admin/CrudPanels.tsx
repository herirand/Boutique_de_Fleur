// NOUVEAU : panneaux CRUD génériques pour les contenus simples.
import { useState, type ReactNode } from 'react'
import { apiErrorMessage, apiFetch } from '@/lib/api'
import {
  AdminEmpty,
  AdminLoading,
  AdminModal,
  AdminNotice,
  useAdminList,
} from './shared'

type FieldType = 'text' | 'textarea' | 'number' | 'checkbox'
type Field = {
  key: string
  label: string
  type?: FieldType
  required?: boolean
  nullable?: boolean
  wide?: boolean
  rows?: number
  placeholder?: string
}
type Value = string | number | boolean | null | undefined
type FormValues = Record<string, Value>

export type CrudColumn<T> = {
  label: string
  render: (item: T) => ReactNode
}

function fieldDefault(field: Field): Value {
  if (field.type === 'checkbox') return false
  return ''
}

function toForm<T extends { id: number }>(item: T, fields: Field[]): FormValues {
  const values: FormValues = {}
  for (const field of fields) {
    const raw = (item as unknown as Record<string, unknown>)[field.key]
    values[field.key] =
      field.type === 'checkbox'
        ? Boolean(raw)
        : raw === null || raw === undefined
          ? ''
          : String(raw)
  }
  return values
}

function toBody(fields: Field[], values: FormValues): Record<string, unknown> {
  const body: Record<string, unknown> = {}
  for (const field of fields) {
    const raw = values[field.key]
    if (field.type === 'checkbox') {
      body[field.key] = Boolean(raw)
      continue
    }
    if (field.type === 'number') {
      if (raw === '' || raw === null || raw === undefined) {
        if (field.nullable) body[field.key] = null
        continue
      }
      body[field.key] = Number(raw)
      continue
    }
    const text = String(raw ?? '').trim()
    if (text === '') {
      if (field.nullable) body[field.key] = null
      continue
    }
    body[field.key] = text
  }
  return body
}

export function CrudPanel<T extends { id: number }>({
  title,
  singular,
  path,
  fields,
  columns,
}: {
  title: string
  singular: string
  path: string
  fields: Field[]
  columns: CrudColumn<T>[]
}) {
  const { items, loading, error, reload } = useAdminList<T>(path)
  const [editing, setEditing] = useState<T | null>(null)
  const [values, setValues] = useState<FormValues>({})
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [failure, setFailure] = useState('')

  const startCreate = () => {
    const next: FormValues = {}
    fields.forEach((field) => {
      next[field.key] = fieldDefault(field)
    })
    setEditing(null)
    setValues(next)
    setOpen(true)
    setFeedback('')
    setFailure('')
  }

  const startEdit = (item: T) => {
    setEditing(item)
    setValues(toForm(item, fields))
    setOpen(true)
    setFeedback('')
    setFailure('')
  }

  const save = async (event: React.FormEvent) => {
    event.preventDefault()
    setSaving(true)
    setFailure('')
    try {
      const body = toBody(fields, values)
      if (editing) {
        await apiFetch<T>(`${path}/${editing.id}`, { method: 'PATCH', body })
      } else {
        await apiFetch<T>(path, { method: 'POST', body })
      }
      setOpen(false)
      setFeedback(editing ? `${singular} mis à jour.` : `${singular} créé.`)
      await reload()
    } catch (caught) {
      setFailure(apiErrorMessage(caught))
    } finally {
      setSaving(false)
    }
  }

  const remove = async (item: T) => {
    if (!window.confirm(`Supprimer « ${singular} » ?`)) return
    setFailure('')
    try {
      await apiFetch<void>(`${path}/${item.id}`, { method: 'DELETE' })
      setFeedback(`${singular} supprimé.`)
      await reload()
    } catch (caught) {
      setFailure(apiErrorMessage(caught))
    }
  }

  return (
    <section className="adminCard">
      <div className="adminCardHead">
        <div>
          <p className="eyebrow">Contenu</p>
          <h2>{title}</h2>
        </div>
        <button className="button dark" type="button" onClick={startCreate}>
          + Nouveau
        </button>
      </div>
      {feedback && <AdminNotice tone="success">{feedback}</AdminNotice>}
      {failure && <AdminNotice>{failure}</AdminNotice>}
      {error && <AdminNotice>{error}</AdminNotice>}
      {loading ? (
        <AdminLoading />
      ) : items.length === 0 ? (
        <AdminEmpty>Aucun élément pour le moment.</AdminEmpty>
      ) : (
        <div className="adminDataTable">
          <div className="adminDataTableHead">
            {columns.map((column) => (
              <span key={column.label}>{column.label}</span>
            ))}
            <span>Actions</span>
          </div>
          {items.map((item) => (
            <article key={item.id}>
              {columns.map((column) => (
                <span key={column.label}>{column.render(item)}</span>
              ))}
              <span className="adminRowActions">
                <button type="button" onClick={() => startEdit(item)}>
                  Modifier
                </button>
                <button type="button" className="danger" onClick={() => void remove(item)}>
                  Supprimer
                </button>
              </span>
            </article>
          ))}
        </div>
      )}
      {open && (
        <AdminModal
          title={editing ? `Modifier · ${singular}` : `Nouveau · ${singular}`}
          onClose={() => setOpen(false)}
          wide
        >
          <form className="adminFormGrid" onSubmit={save}>
            {fields.map((field) => (
              <label
                key={field.key}
                className={field.wide || field.type === 'textarea' ? 'wide' : ''}
              >
                {field.label}
                {field.type === 'textarea' ? (
                  <textarea
                    rows={field.rows ?? 5}
                    required={field.required}
                    placeholder={field.placeholder}
                    value={String(values[field.key] ?? '')}
                    onChange={(event) =>
                      setValues((current) => ({
                        ...current,
                        [field.key]: event.target.value,
                      }))
                    }
                  />
                ) : field.type === 'checkbox' ? (
                  <input
                    type="checkbox"
                    checked={Boolean(values[field.key])}
                    onChange={(event) =>
                      setValues((current) => ({
                        ...current,
                        [field.key]: event.target.checked,
                      }))
                    }
                  />
                ) : (
                  <input
                    type={field.type === 'number' ? 'number' : 'text'}
                    required={field.required}
                    placeholder={field.placeholder}
                    value={String(values[field.key] ?? '')}
                    onChange={(event) =>
                      setValues((current) => ({
                        ...current,
                        [field.key]: event.target.value,
                      }))
                    }
                  />
                )}
              </label>
            ))}
            {failure && <AdminNotice>{failure}</AdminNotice>}
            <div className="adminFormActions">
              <button
                type="button"
                className="button ghost"
                onClick={() => setOpen(false)}
              >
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

type IdName = { id: number; labelFr: string; isActive: boolean; sortOrder: number }

export function CategoryPanel() {
  return (
    <CrudPanel<IdName & { slug: string; descriptionFr: string | null }>
      title="Catégories"
      singular="Catégorie"
      path="/admin/categories"
      fields={[
        { key: 'labelFr', label: 'Nom (français)', required: true },
        { key: 'labelEn', label: 'Nom (anglais)', nullable: true },
        { key: 'slug', label: 'Slug', required: true },
        { key: 'sortOrder', label: 'Ordre', type: 'number' },
        { key: 'descriptionFr', label: 'Description (français)', type: 'textarea', nullable: true },
        { key: 'descriptionEn', label: 'Description (anglais)', type: 'textarea', nullable: true },
        { key: 'isActive', label: 'Active', type: 'checkbox' },
      ]}
      columns={[
        { label: 'Nom', render: (item) => item.labelFr },
        { label: 'Slug', render: (item) => item.slug },
        { label: 'Ordre', render: (item) => item.sortOrder },
        {
          label: 'Statut',
          render: (item) => (
            <span className={item.isActive ? 'status' : 'status muted'}>
              {item.isActive ? 'Active' : 'Inactive'}
            </span>
          ),
        },
      ]}
    />
  )
}

type FaqRow = {
  id: number
  questionFr: string
  answerFr: string
  sortOrder: number
  isPublished: boolean
}

export function FaqPanel() {
  return (
    <CrudPanel<FaqRow>
      title="Questions fréquentes"
      singular="FAQ"
      path="/admin/faqs"
      fields={[
        { key: 'questionFr', label: 'Question (français)', required: true },
        { key: 'questionEn', label: 'Question (anglais)', nullable: true },
        { key: 'answerFr', label: 'Réponse (français)', type: 'textarea', required: true },
        { key: 'answerEn', label: 'Réponse (anglais)', type: 'textarea', nullable: true },
        { key: 'sortOrder', label: 'Ordre', type: 'number' },
        { key: 'isPublished', label: 'Publiée', type: 'checkbox' },
      ]}
      columns={[
        { label: 'Question', render: (item) => item.questionFr },
        {
          label: 'Réponse',
          render: (item) =>
            item.answerFr.length > 90 ? `${item.answerFr.slice(0, 90)}…` : item.answerFr,
        },
        { label: 'Ordre', render: (item) => item.sortOrder },
        {
          label: 'Statut',
          render: (item) => (
            <span className={item.isPublished ? 'status' : 'status muted'}>
              {item.isPublished ? 'Publiée' : 'Brouillon'}
            </span>
          ),
        },
      ]}
    />
  )
}

type ContactRow = { id: number; labelFr: string; sortOrder: number; isActive: boolean }

function ContactOptionPanel({ title, path }: { title: string; path: string }) {
  return (
    <CrudPanel<ContactRow>
      title={title}
      singular={title}
      path={path}
      fields={[
        { key: 'labelFr', label: 'Libellé (français)', required: true },
        { key: 'labelEn', label: 'Libellé (anglais)', nullable: true },
        { key: 'sortOrder', label: 'Ordre', type: 'number' },
        { key: 'isActive', label: 'Actif', type: 'checkbox' },
      ]}
      columns={[
        { label: 'Libellé', render: (item) => item.labelFr },
        { label: 'Ordre', render: (item) => item.sortOrder },
        {
          label: 'Statut',
          render: (item) => (
            <span className={item.isActive ? 'status' : 'status muted'}>
              {item.isActive ? 'Actif' : 'Inactif'}
            </span>
          ),
        },
      ]}
    />
  )
}

export function ContactOptionsPanel() {
  return (
    <div className="adminStack">
      <ContactOptionPanel
        title="Types d’événement"
        path="/admin/contact-options/event-types"
      />
      <ContactOptionPanel
        title="Prestations"
        path="/admin/contact-options/services"
      />
    </div>
  )
}

type PageRow = {
  id: number
  slug: string
  titleFr: string
  bodyFr: string
  isPublished: boolean
}

export function ContentPagesPanel() {
  return (
    <CrudPanel<PageRow>
      title="Pages de contenu"
      singular="Page"
      path="/admin/content-pages"
      fields={[
        { key: 'titleFr', label: 'Titre (français)', required: true },
        { key: 'titleEn', label: 'Titre (anglais)', nullable: true },
        { key: 'slug', label: 'Slug', required: true },
        {
          key: 'bodyFr',
          label: 'Contenu (français)',
          type: 'textarea',
          rows: 10,
          required: true,
        },
        { key: 'bodyEn', label: 'Contenu (anglais)', type: 'textarea', rows: 8, nullable: true },
        { key: 'isPublished', label: 'Publiée', type: 'checkbox' },
      ]}
      columns={[
        { label: 'Titre', render: (item) => item.titleFr },
        { label: 'Slug', render: (item) => item.slug },
        {
          label: 'Contenu',
          render: (item) =>
            item.bodyFr.length > 90 ? `${item.bodyFr.slice(0, 90)}…` : item.bodyFr,
        },
        {
          label: 'Statut',
          render: (item) => (
            <span className={item.isPublished ? 'status' : 'status muted'}>
              {item.isPublished ? 'Publiée' : 'Brouillon'}
            </span>
          ),
        },
      ]}
    />
  )
}
