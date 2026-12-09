import { useEffect, useState } from 'react'
import type { ApiSettings } from '@/api/types'
import { apiErrorMessage, apiFetch } from '@/lib/api'
import { AdminLoading, AdminNotice } from './shared'

type SettingsForm = {
  shopName: string
  address: string
  hoursFr: string
  hoursEn: string
  instagram: string
  facebook: string
  whatsappNumber: string
  email: string
  // NOUVEAU : coordonnées MVola affichées au checkout et sur la confirmation.
  mvolaNumber: string
  mvolaName: string
  currency: string
  vasePriceAriary: string
  surMesureMinAriary: string
  pickupFree: boolean
  defaultLocale: string
}

const emptyForm: SettingsForm = {
  shopName: '',
  address: '',
  hoursFr: '',
  hoursEn: '',
  instagram: '',
  facebook: '',
  whatsappNumber: '',
  email: '',
  // NOUVEAU : coordonnées MVola.
  mvolaNumber: '',
  mvolaName: '',
  currency: 'MGA',
  vasePriceAriary: '0',
  surMesureMinAriary: '0',
  pickupFree: true,
  defaultLocale: 'fr',
}

function toForm(settings: ApiSettings): SettingsForm {
  return {
    shopName: settings.shopName,
    address: settings.address,
    hoursFr: settings.hoursFr ?? '',
    hoursEn: settings.hoursEn ?? '',
    instagram: settings.instagram ?? '',
    facebook: settings.facebook ?? '',
    whatsappNumber: settings.whatsappNumber ?? '',
    email: settings.email ?? '',
    // NOUVEAU : coordonnées MVola.
    mvolaNumber: settings.mvolaNumber ?? '',
    mvolaName: settings.mvolaName ?? '',
    currency: settings.currency,
    vasePriceAriary: String(settings.vasePriceAriary),
    surMesureMinAriary: String(settings.surMesureMinAriary),
    pickupFree: settings.pickupFree,
    defaultLocale: settings.defaultLocale,
  }
}

export function SettingsPanel() {
  const [form, setForm] = useState<SettingsForm>(emptyForm)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [failure, setFailure] = useState('')

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const settings = await apiFetch<ApiSettings>('/admin/settings')
      setForm(toForm(settings))
    } catch (caught) {
      setError(apiErrorMessage(caught))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  const update = (key: keyof SettingsForm, value: string | boolean) =>
    setForm((current) => ({ ...current, [key]: value }))

  const save = async (event: React.FormEvent) => {
    event.preventDefault()
    setSaving(true)
    setFeedback('')
    setFailure('')
    try {
      await apiFetch<ApiSettings>('/admin/settings', {
        method: 'PATCH',
        body: {
          shopName: form.shopName,
          address: form.address,
          hoursFr: form.hoursFr || null,
          hoursEn: form.hoursEn || null,
          instagram: form.instagram || null,
          facebook: form.facebook || null,
          whatsappNumber: form.whatsappNumber || null,
          // MODIFIÉ : l'e-mail était édité mais jamais envoyé au backend.
          email: form.email || null,
          // NOUVEAU : coordonnées MVola.
          mvolaNumber: form.mvolaNumber || null,
          mvolaName: form.mvolaName || null,
          currency: form.currency,
          vasePriceAriary: Number(form.vasePriceAriary || 0),
          surMesureMinAriary: Number(form.surMesureMinAriary || 0),
          pickupFree: form.pickupFree,
          defaultLocale: form.defaultLocale,
        },
      })
      setFeedback('Réglages enregistrés.')
      await load()
    } catch (caught) {
      setFailure(apiErrorMessage(caught))
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <AdminLoading />

  return (
    <section className="adminCard">
      <div className="adminCardHead">
        <div>
          <p className="eyebrow">Configuration</p>
          <h2>Réglages</h2>
        </div>
      </div>
      {error && <AdminNotice>{error}</AdminNotice>}
      <form className="adminFormGrid" onSubmit={save}>
        <label>
          Nom de la boutique
          <input
            required
            value={form.shopName}
            onChange={(event) => update('shopName', event.target.value)}
          />
        </label>
        <label>
          Devise
          <input
            required
            maxLength={3}
            value={form.currency}
            onChange={(event) => update('currency', event.target.value.toUpperCase())}
          />
        </label>
        <label className="wide">
          Adresse
          <input
            required
            value={form.address}
            onChange={(event) => update('address', event.target.value)}
          />
        </label>
        <label className="wide">
          Horaires (français)
          <textarea
            rows={3}
            value={form.hoursFr}
            onChange={(event) => update('hoursFr', event.target.value)}
          />
        </label>
        <label className="wide">
          Horaires (anglais)
          <textarea
            rows={3}
            value={form.hoursEn}
            onChange={(event) => update('hoursEn', event.target.value)}
          />
        </label>
        <label>
          Instagram
          <input
            value={form.instagram}
            onChange={(event) => update('instagram', event.target.value)}
          />
        </label>
        <label>
          Facebook
          <input
            value={form.facebook}
            onChange={(event) => update('facebook', event.target.value)}
          />
        </label>
        <label>
          WhatsApp
          <input
            value={form.whatsappNumber}
            onChange={(event) => update('whatsappNumber', event.target.value)}
          />
        </label>
        <label>
          Email
          <input
            value={form.email}
            onChange={(event) => update('email', event.target.value)}
          />
        </label>
        {/* NOUVEAU : coordonnées MVola utilisées au checkout et sur la confirmation. */}
        <label>
          Numéro MVola
          <input
            value={form.mvolaNumber}
            onChange={(event) => update('mvolaNumber', event.target.value)}
            placeholder="034 00 000 00"
          />
        </label>
        <label>
          Titulaire du compte MVola
          <input
            value={form.mvolaName}
            onChange={(event) => update('mvolaName', event.target.value)}
            placeholder="Nom affiché sur le compte"
          />
        </label>
        <label>
          Prix du vase (Ar)
          <input
            type="number"
            min={0}
            value={form.vasePriceAriary}
            onChange={(event) => update('vasePriceAriary', event.target.value)}
          />
        </label>
        <label>
          Minimum sur mesure (Ar)
          <input
            type="number"
            min={0}
            value={form.surMesureMinAriary}
            onChange={(event) => update('surMesureMinAriary', event.target.value)}
          />
        </label>
        <label>
          Langue par défaut
          <select
            value={form.defaultLocale}
            onChange={(event) => update('defaultLocale', event.target.value)}
          >
            <option value="fr">Français</option>
            <option value="en">Anglais</option>
          </select>
        </label>
        <label className="checkboxLabel wide">
          <input
            type="checkbox"
            checked={form.pickupFree}
            onChange={(event) => update('pickupFree', event.target.checked)}
          />
          Retrait à l’atelier gratuit
        </label>
        {feedback && <AdminNotice tone="success">{feedback}</AdminNotice>}
        {failure && <AdminNotice>{failure}</AdminNotice>}
        <div className="adminFormActions">
          <button className="button dark" disabled={saving}>
            {saving ? 'Enregistrement…' : 'Enregistrer les réglages'}
          </button>
        </div>
      </form>
    </section>
  )
}
