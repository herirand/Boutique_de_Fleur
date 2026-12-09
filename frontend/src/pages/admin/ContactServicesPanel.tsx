// NOUVEAU : gestion des prestations de contact et de leurs montants multiples.
import { useEffect, useState } from 'react'
import { apiErrorMessage, apiFetch } from '@/lib/api'
import {
  AdminEmpty,
  AdminLoading,
  AdminModal,
  AdminNotice,
  adminMoney,
  useAdminList,
} from './shared'

type ServiceRow = {
  id: number
  labelFr: string
  labelEn: string | null
  sortOrder: number
  isActive: boolean
  priceAriary: number
}

type PriceOption = {
  id: number
  serviceId: number
  priceAriary: number
  sortOrder: number
  isActive: boolean
}

type ServiceForm = {
  labelFr: string
  labelEn: string
  sortOrder: string
  isActive: boolean
}

const emptyService: ServiceForm = {
  labelFr: '',
  labelEn: '',
  sortOrder: '0',
  isActive: true,
}

export function ContactServicesPanel() {
  const { items, loading, error, reload } = useAdminList<ServiceRow>(
    '/admin/contact-options/services',
  )
  const [serviceOpen, setServiceOpen] = useState(false)
  const [editing, setEditing] = useState<ServiceRow | null>(null)
  const [form, setForm] = useState<ServiceForm>(emptyService)
  const [saving, setSaving] = useState(false)
  const [failure, setFailure] = useState('')
  const [feedback, setFeedback] = useState('')

  const [priceService, setPriceService] = useState<ServiceRow | null>(null)
  const [options, setOptions] = useState<PriceOption[]>([])
  const [optionsLoading, setOptionsLoading] = useState(false)
  const [newAmount, setNewAmount] = useState('')
  const [optionSavingId, setOptionSavingId] = useState<number | null>(null)
  const [optionFailure, setOptionFailure] = useState('')

  const startCreate = () => {
    setEditing(null)
    setForm(emptyService)
    setServiceOpen(true)
    setFailure('')
  }

  const startEdit = (service: ServiceRow) => {
    setEditing(service)
    setForm({
      labelFr: service.labelFr,
      labelEn: service.labelEn ?? '',
      sortOrder: String(service.sortOrder),
      isActive: service.isActive,
    })
    setServiceOpen(true)
    setFailure('')
  }

  const saveService = async (event: React.FormEvent) => {
    event.preventDefault()
    setSaving(true)
    setFailure('')
    try {
      const body = {
        labelFr: form.labelFr,
        labelEn: form.labelEn || null,
        sortOrder: Number(form.sortOrder || 0),
        isActive: form.isActive,
      }
      if (editing) {
        await apiFetch<ServiceRow>(`/admin/contact-options/services/${editing.id}`, {
          method: 'PATCH',
          body,
        })
      } else {
        await apiFetch<ServiceRow>('/admin/contact-options/services', {
          method: 'POST',
          body,
        })
      }
      setServiceOpen(false)
      setFeedback(editing ? 'Prestation mise à jour.' : 'Prestation créée.')
      await reload()
    } catch (caught) {
      setFailure(apiErrorMessage(caught))
    } finally {
      setSaving(false)
    }
  }

  const removeService = async (service: ServiceRow) => {
    if (!window.confirm(`Désactiver la prestation « ${service.labelFr} » ?`)) return
    setFailure('')
    try {
      await apiFetch<void>(`/admin/contact-options/services/${service.id}`, {
        method: 'DELETE',
      })
      setFeedback('Prestation désactivée.')
      await reload()
    } catch (caught) {
      setFailure(apiErrorMessage(caught))
    }
  }

  const loadOptions = async (serviceId: number) => {
    setOptionsLoading(true)
    setOptionFailure('')
    try {
      const rows = await apiFetch<PriceOption[]>(
        `/admin/contact-options/services/${serviceId}/price-options`,
      )
      setOptions(rows)
    } catch (caught) {
      setOptionFailure(apiErrorMessage(caught))
    } finally {
      setOptionsLoading(false)
    }
  }

  const openPrices = (service: ServiceRow) => {
    setPriceService(service)
    setOptions([])
    setNewAmount('')
    setOptionFailure('')
    void loadOptions(service.id)
  }

  const addOption = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!priceService) return
    const amount = Number(newAmount)
    if (!Number.isFinite(amount) || amount < 0) {
      setOptionFailure('Montant invalide.')
      return
    }
    setOptionFailure('')
    try {
      await apiFetch<PriceOption>(
        `/admin/contact-options/services/${priceService.id}/price-options`,
        {
          method: 'POST',
          body: { priceAriary: amount, sortOrder: options.length },
        },
      )
      setNewAmount('')
      await loadOptions(priceService.id)
    } catch (caught) {
      setOptionFailure(apiErrorMessage(caught))
    }
  }

  const saveOption = async (option: PriceOption, amount: number) => {
    if (!priceService) return
    setOptionSavingId(option.id)
    setOptionFailure('')
    try {
      await apiFetch<PriceOption>(
        `/admin/contact-options/services/${priceService.id}/price-options/${option.id}`,
        { method: 'PATCH', body: { priceAriary: amount } },
      )
      await loadOptions(priceService.id)
    } catch (caught) {
      setOptionFailure(apiErrorMessage(caught))
    } finally {
      setOptionSavingId(null)
    }
  }

  const removeOption = async (option: PriceOption) => {
    if (!priceService) return
    if (!window.confirm(`Supprimer le montant ${adminMoney(option.priceAriary)} ?`)) return
    setOptionSavingId(option.id)
    setOptionFailure('')
    try {
      await apiFetch<void>(
        `/admin/contact-options/services/${priceService.id}/price-options/${option.id}`,
        { method: 'DELETE' },
      )
      await loadOptions(priceService.id)
    } catch (caught) {
      setOptionFailure(apiErrorMessage(caught))
    } finally {
      setOptionSavingId(null)
    }
  }

  return (
    <div className="adminStack">
      <section className="adminCard">
        <div className="adminCardHead">
          <div>
            <p className="eyebrow">Prestations</p>
            <h2>Montants proposés</h2>
          </div>
          <button className="button dark" type="button" onClick={startCreate}>
            + Nouvelle prestation
          </button>
        </div>
        {feedback && <AdminNotice tone="success">{feedback}</AdminNotice>}
        {failure && <AdminNotice>{failure}</AdminNotice>}
        {error && <AdminNotice>{error}</AdminNotice>}
        {loading ? (
          <AdminLoading />
        ) : items.length === 0 ? (
          <AdminEmpty>Aucune prestation.</AdminEmpty>
        ) : (
          <div className="adminDataTable adminServiceTable">
            <div className="adminDataTableHead">
              <span>Libellé</span>
              <span>Ordre</span>
              <span>Statut</span>
              <span>Actions</span>
            </div>
            {items.map((service) => (
              <article key={service.id}>
                <span>
                  {service.labelFr}
                  {service.labelEn && (
                    <small className="adminSubline">{service.labelEn}</small>
                  )}
                </span>
                <span>{service.sortOrder}</span>
                <span>
                  <span className={service.isActive ? 'status' : 'status muted'}>
                    {service.isActive ? 'Active' : 'Inactive'}
                  </span>
                </span>
                <span className="adminRowActions">
                  <button type="button" onClick={() => startEdit(service)}>
                    Modifier
                  </button>
                  <button type="button" onClick={() => openPrices(service)}>
                    Montants
                  </button>
                  <button
                    type="button"
                    className="danger"
                    onClick={() => void removeService(service)}
                  >
                    Désactiver
                  </button>
                </span>
              </article>
            ))}
          </div>
        )}
      </section>

      {serviceOpen && (
        <AdminModal
          title={editing ? 'Modifier la prestation' : 'Nouvelle prestation'}
          onClose={() => setServiceOpen(false)}
        >
          <form className="adminFormGrid" onSubmit={saveService}>
            <label>
              Libellé (français)
              <input
                required
                value={form.labelFr}
                onChange={(event) =>
                  setForm((current) => ({ ...current, labelFr: event.target.value }))
                }
              />
            </label>
            <label>
              Libellé (anglais)
              <input
                value={form.labelEn}
                onChange={(event) =>
                  setForm((current) => ({ ...current, labelEn: event.target.value }))
                }
              />
            </label>
            <label>
              Ordre
              <input
                type="number"
                value={form.sortOrder}
                onChange={(event) =>
                  setForm((current) => ({ ...current, sortOrder: event.target.value }))
                }
              />
            </label>
            <label className="checkboxLabel">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(event) =>
                  setForm((current) => ({ ...current, isActive: event.target.checked }))
                }
              />
              Prestation active
            </label>
            {failure && <AdminNotice>{failure}</AdminNotice>}
            <div className="adminFormActions">
              <button
                type="button"
                className="button ghost"
                onClick={() => setServiceOpen(false)}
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

      {priceService && (
        <AdminModal
          title={`Montants · ${priceService.labelFr}`}
          onClose={() => setPriceService(null)}
          wide
        >
          {optionFailure && <AdminNotice>{optionFailure}</AdminNotice>}
          <form className="adminInlineForm" onSubmit={addOption}>
            <label>
              Nouveau montant (Ar)
              <input
                type="number"
                min={0}
                required
                value={newAmount}
                onChange={(event) => setNewAmount(event.target.value)}
              />
            </label>
            <button className="button dark" type="submit">
              + Ajouter
            </button>
          </form>
          {optionsLoading ? (
            <AdminLoading />
          ) : options.length === 0 ? (
            <AdminEmpty>Aucun montant pour cette prestation.</AdminEmpty>
          ) : (
            <div className="adminDataTable adminPriceTable">
              <div className="adminDataTableHead">
                <span>Montant (Ar)</span>
                <span>Affiché client</span>
                <span>Actions</span>
              </div>
              {options.map((option) => (
                <PriceOptionRow
                  key={option.id}
                  option={option}
                  saving={optionSavingId === option.id}
                  onSave={(amount) => void saveOption(option, amount)}
                  onDelete={() => void removeOption(option)}
                />
              ))}
            </div>
          )}
        </AdminModal>
      )}
    </div>
  )
}

function PriceOptionRow({
  option,
  saving,
  onSave,
  onDelete,
}: {
  option: PriceOption
  saving: boolean
  onSave: (amount: number) => void
  onDelete: () => void
}) {
  const [value, setValue] = useState(String(option.priceAriary))

  useEffect(() => {
    setValue(String(option.priceAriary))
  }, [option.priceAriary])

  const dirty = value !== String(option.priceAriary)

  return (
    <article>
      <span>
        <input
          type="number"
          min={0}
          value={value}
          aria-label="Montant en Ariary"
          onChange={(event) => setValue(event.target.value)}
        />
      </span>
      <span>{adminMoney(option.priceAriary)}</span>
      <span className="adminRowActions">
        <button
          type="button"
          disabled={saving || !dirty}
          onClick={() => onSave(Number(value) || 0)}
        >
          Enregistrer
        </button>
        <button type="button" className="danger" disabled={saving} onClick={onDelete}>
          Supprimer
        </button>
      </span>
    </article>
  )
}
