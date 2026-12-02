// NOUVEAU : zones et quartiers de livraison.
import { useState } from 'react'
import type { ApiDeliveryNeighborhood, ApiDeliveryZone } from '@/api/types'
import { apiErrorMessage, apiFetch } from '@/lib/api'
import {
  AdminEmpty,
  AdminLoading,
  AdminModal,
  AdminNotice,
  adminMoney,
  useAdminList,
} from './shared'

type ZoneForm = {
  slug: string
  nameFr: string
  nameEn: string
  feeAriary: string
  sortOrder: string
  isActive: boolean
}

type NeighborhoodForm = {
  name: string
  sortOrder: string
  isActive: boolean
}

const emptyZone: ZoneForm = {
  slug: '',
  nameFr: '',
  nameEn: '',
  feeAriary: '',
  sortOrder: '0',
  isActive: true,
}

const emptyNeighborhood: NeighborhoodForm = {
  name: '',
  sortOrder: '0',
  isActive: true,
}

export function DeliveryPanel() {
  const { items: zones, loading, error, reload } = useAdminList<ApiDeliveryZone>(
    '/admin/delivery/zones',
  )
  const [zoneOpen, setZoneOpen] = useState(false)
  const [editingZone, setEditingZone] = useState<ApiDeliveryZone | null>(null)
  const [zoneForm, setZoneForm] = useState<ZoneForm>(emptyZone)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [neighborhoodOpen, setNeighborhoodOpen] = useState(false)
  const [editingNeighborhood, setEditingNeighborhood] =
    useState<ApiDeliveryNeighborhood | null>(null)
  const [neighborhoodForm, setNeighborhoodForm] =
    useState<NeighborhoodForm>(emptyNeighborhood)
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [failure, setFailure] = useState('')

  const selected = zones.find((zone) => zone.id === selectedId) ?? zones[0] ?? null

  const startCreateZone = () => {
    setEditingZone(null)
    setZoneForm(emptyZone)
    setZoneOpen(true)
    setFailure('')
  }

  const startEditZone = (zone: ApiDeliveryZone) => {
    setEditingZone(zone)
    setZoneForm({
      slug: zone.slug,
      nameFr: zone.nameFr,
      nameEn: zone.nameEn ?? '',
      feeAriary: zone.feeAriary === null ? '' : String(zone.feeAriary),
      sortOrder: String(zone.sortOrder),
      isActive: zone.isActive,
    })
    setZoneOpen(true)
    setFailure('')
  }

  const saveZone = async (event: React.FormEvent) => {
    event.preventDefault()
    setSaving(true)
    setFailure('')
    try {
      const body = {
        slug: zoneForm.slug,
        nameFr: zoneForm.nameFr,
        nameEn: zoneForm.nameEn || null,
        feeAriary: zoneForm.feeAriary === '' ? null : Number(zoneForm.feeAriary),
        sortOrder: Number(zoneForm.sortOrder || 0),
        isActive: zoneForm.isActive,
      }
      if (editingZone) {
        await apiFetch<ApiDeliveryZone>(`/admin/delivery/zones/${editingZone.id}`, {
          method: 'PATCH',
          body,
        })
      } else {
        await apiFetch<ApiDeliveryZone>('/admin/delivery/zones', {
          method: 'POST',
          body,
        })
      }
      setZoneOpen(false)
      setFeedback(editingZone ? 'Zone mise à jour.' : 'Zone créée.')
      await reload()
    } catch (caught) {
      setFailure(apiErrorMessage(caught))
    } finally {
      setSaving(false)
    }
  }

  const removeZone = async (zone: ApiDeliveryZone) => {
    if (!window.confirm(`Désactiver la zone « ${zone.nameFr} » ?`)) return
    setFailure('')
    try {
      await apiFetch<void>(`/admin/delivery/zones/${zone.id}`, { method: 'DELETE' })
      setFeedback('Zone désactivée.')
      await reload()
    } catch (caught) {
      setFailure(apiErrorMessage(caught))
    }
  }

  const startCreateNeighborhood = () => {
    setEditingNeighborhood(null)
    setNeighborhoodForm(emptyNeighborhood)
    setNeighborhoodOpen(true)
    setFailure('')
  }

  const startEditNeighborhood = (neighborhood: ApiDeliveryNeighborhood) => {
    setEditingNeighborhood(neighborhood)
    setNeighborhoodForm({
      name: neighborhood.name,
      sortOrder: String(neighborhood.sortOrder),
      isActive: neighborhood.isActive,
    })
    setNeighborhoodOpen(true)
    setFailure('')
  }

  const saveNeighborhood = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!selected) return
    setSaving(true)
    setFailure('')
    try {
      const body = {
        name: neighborhoodForm.name,
        sortOrder: Number(neighborhoodForm.sortOrder || 0),
        isActive: neighborhoodForm.isActive,
      }
      if (editingNeighborhood) {
        await apiFetch<ApiDeliveryNeighborhood>(
          `/admin/delivery/neighborhoods/${editingNeighborhood.id}`,
          { method: 'PATCH', body },
        )
      } else {
        await apiFetch<ApiDeliveryNeighborhood>(
          `/admin/delivery/zones/${selected.id}/neighborhoods`,
          { method: 'POST', body },
        )
      }
      setNeighborhoodOpen(false)
      setFeedback(editingNeighborhood ? 'Quartier mis à jour.' : 'Quartier ajouté.')
      await reload()
    } catch (caught) {
      setFailure(apiErrorMessage(caught))
    } finally {
      setSaving(false)
    }
  }

  const removeNeighborhood = async (neighborhood: ApiDeliveryNeighborhood) => {
    if (!window.confirm(`Désactiver « ${neighborhood.name} » ?`)) return
    setFailure('')
    try {
      await apiFetch<void>(`/admin/delivery/neighborhoods/${neighborhood.id}`, {
        method: 'DELETE',
      })
      setFeedback('Quartier désactivé.')
      await reload()
    } catch (caught) {
      setFailure(apiErrorMessage(caught))
    }
  }

  return (
    <div className="adminStack">
      <section className="adminCard">
        <div className="adminCardHead">
          <div>
            <p className="eyebrow">Logistique</p>
            <h2>Zones de livraison</h2>
          </div>
          <button className="button dark" type="button" onClick={startCreateZone}>
            + Nouvelle zone
          </button>
        </div>
        {feedback && <AdminNotice tone="success">{feedback}</AdminNotice>}
        {failure && <AdminNotice>{failure}</AdminNotice>}
        {error && <AdminNotice>{error}</AdminNotice>}
        {loading ? (
          <AdminLoading />
        ) : zones.length === 0 ? (
          <AdminEmpty>Aucune zone.</AdminEmpty>
        ) : (
          <div className="adminDataTable">
            <div className="adminDataTableHead">
              <span>Zone</span>
              <span>Frais</span>
              <span>Quartiers</span>
              <span>Statut</span>
              <span>Actions</span>
            </div>
            {zones.map((zone) => (
              <article
                key={zone.id}
                className={selected?.id === zone.id ? 'selected' : ''}
                onClick={() => setSelectedId(zone.id)}
              >
                <span>
                  {zone.nameFr}
                  <small className="adminSubline">{zone.slug}</small>
                </span>
                <span>{adminMoney(zone.feeAriary)}</span>
                <span>{zone.neighborhoods.length}</span>
                <span>
                  <span className={zone.isActive ? 'status' : 'status muted'}>
                    {zone.isActive ? 'Active' : 'Inactive'}
                  </span>
                </span>
                <span className="adminRowActions">
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation()
                      startEditZone(zone)
                    }}
                  >
                    Modifier
                  </button>
                  <button
                    type="button"
                    className="danger"
                    onClick={(event) => {
                      event.stopPropagation()
                      void removeZone(zone)
                    }}
                  >
                    Désactiver
                  </button>
                </span>
              </article>
            ))}
          </div>
        )}
      </section>

      {selected && (
        <section className="adminCard">
          <div className="adminCardHead">
            <div>
              <p className="eyebrow">Zone sélectionnée</p>
              <h2>Quartiers · {selected.nameFr}</h2>
            </div>
            <button className="button dark" type="button" onClick={startCreateNeighborhood}>
              + Nouveau quartier
            </button>
          </div>
          {selected.neighborhoods.length === 0 ? (
            <AdminEmpty>Aucun quartier pour cette zone.</AdminEmpty>
          ) : (
            <div className="adminDataTable">
              <div className="adminDataTableHead">
                <span>Quartier</span>
                <span>Ordre</span>
                <span>Statut</span>
                <span>Actions</span>
              </div>
              {selected.neighborhoods.map((neighborhood) => (
                <article key={neighborhood.id}>
                  <span>{neighborhood.name}</span>
                  <span>{neighborhood.sortOrder}</span>
                  <span>
                    <span className={neighborhood.isActive ? 'status' : 'status muted'}>
                      {neighborhood.isActive ? 'Actif' : 'Inactif'}
                    </span>
                  </span>
                  <span className="adminRowActions">
                    <button type="button" onClick={() => startEditNeighborhood(neighborhood)}>
                      Modifier
                    </button>
                    <button
                      type="button"
                      className="danger"
                      onClick={() => void removeNeighborhood(neighborhood)}
                    >
                      Désactiver
                    </button>
                  </span>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {zoneOpen && (
        <AdminModal
          title={editingZone ? 'Modifier la zone' : 'Nouvelle zone'}
          onClose={() => setZoneOpen(false)}
        >
          <form className="adminFormGrid" onSubmit={saveZone}>
            <label>
              Nom (français)
              <input
                required
                value={zoneForm.nameFr}
                onChange={(event) =>
                  setZoneForm((current) => ({ ...current, nameFr: event.target.value }))
                }
              />
            </label>
            <label>
              Slug
              <input
                required
                value={zoneForm.slug}
                onChange={(event) =>
                  setZoneForm((current) => ({ ...current, slug: event.target.value }))
                }
              />
            </label>
            <label>
              Nom (anglais)
              <input
                value={zoneForm.nameEn}
                onChange={(event) =>
                  setZoneForm((current) => ({ ...current, nameEn: event.target.value }))
                }
              />
            </label>
            <label>
              Frais (Ar) <small>vide = à confirmer</small>
              <input
                type="number"
                min={0}
                value={zoneForm.feeAriary}
                onChange={(event) =>
                  setZoneForm((current) => ({ ...current, feeAriary: event.target.value }))
                }
              />
            </label>
            <label>
              Ordre
              <input
                type="number"
                value={zoneForm.sortOrder}
                onChange={(event) =>
                  setZoneForm((current) => ({ ...current, sortOrder: event.target.value }))
                }
              />
            </label>
            <label className="checkboxLabel">
              <input
                type="checkbox"
                checked={zoneForm.isActive}
                onChange={(event) =>
                  setZoneForm((current) => ({ ...current, isActive: event.target.checked }))
                }
              />
              Zone active
            </label>
            {failure && <AdminNotice>{failure}</AdminNotice>}
            <div className="adminFormActions">
              <button type="button" className="button ghost" onClick={() => setZoneOpen(false)}>
                Annuler
              </button>
              <button className="button dark" disabled={saving}>
                {saving ? 'Enregistrement…' : 'Enregistrer'}
              </button>
            </div>
          </form>
        </AdminModal>
      )}

      {neighborhoodOpen && selected && (
        <AdminModal
          title={editingNeighborhood ? 'Modifier le quartier' : 'Nouveau quartier'}
          onClose={() => setNeighborhoodOpen(false)}
        >
          <form className="adminFormGrid" onSubmit={saveNeighborhood}>
            <label className="wide">
              Nom du quartier
              <input
                required
                value={neighborhoodForm.name}
                onChange={(event) =>
                  setNeighborhoodForm((current) => ({
                    ...current,
                    name: event.target.value,
                  }))
                }
              />
            </label>
            <label>
              Ordre
              <input
                type="number"
                value={neighborhoodForm.sortOrder}
                onChange={(event) =>
                  setNeighborhoodForm((current) => ({
                    ...current,
                    sortOrder: event.target.value,
                  }))
                }
              />
            </label>
            <label className="checkboxLabel">
              <input
                type="checkbox"
                checked={neighborhoodForm.isActive}
                onChange={(event) =>
                  setNeighborhoodForm((current) => ({
                    ...current,
                    isActive: event.target.checked,
                  }))
                }
              />
              Quartier actif
            </label>
            {failure && <AdminNotice>{failure}</AdminNotice>}
            <div className="adminFormActions">
              <button
                type="button"
                className="button ghost"
                onClick={() => setNeighborhoodOpen(false)}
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
    </div>
  )
}
