import { useEffect, useState } from 'react'
import type { ApiQuote, ApiQuoteListResponse } from '@/api/types'
import { apiFetch } from '@/lib/api'
import type { Page } from '@/types'
import { useAuth } from '@/context/AuthContext'
import { Dashboard } from './admin/Dashboard'
import { ProductPanel } from './admin/ProductPanel'
import { CategoryPanel, ContentPagesPanel, ContactOptionsPanel, FaqPanel } from './admin/CrudPanels'
import { ContactServicesPanel } from './admin/ContactServicesPanel'
import { MediaPanel } from './admin/MediaPanel'
import { GalleryPanel } from './admin/GalleryPanel'
import { DeliveryPanel } from './admin/DeliveryPanel'
import { OrdersPanel } from './admin/OrdersPanel'
import { QuotesPanel } from './admin/QuotesPanel'
import { SettingsPanel } from './admin/SettingsPanel'
import './admin/admin.css'

const tabs = [
  'Tableau de bord',
  'Produits',
  'Catégories',
  'Médias',
  'Galerie',
  'FAQ',
  'Contact',
  'Prestations',
  'Pages',
  'Livraison',
  'Commandes',
  'Devis',
  'Réglages',
]

export default function Admin({ go }: { go: (p: Page) => void }) {
  const { admin, loading, logout } = useAuth()
  const [tab, setTab] = useState('Tableau de bord')
  const [newQuotes, setNewQuotes] = useState(0)

  // NOUVEAU : badge des nouvelles demandes de devis.
  useEffect(() => {
    if (!admin) return
    let cancelled = false
    const load = async () => {
      try {
        const data = await apiFetch<ApiQuoteListResponse | ApiQuote[]>('/admin/quotes?status=new&limit=1')
        if (cancelled) return
        if (Array.isArray(data)) setNewQuotes(data.length)
        else setNewQuotes(data.total)
      } catch {
        if (!cancelled) setNewQuotes(0)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [admin, tab])

  useEffect(() => {
    if (!loading && !admin) go('login')
  }, [admin, go, loading])

  if (loading) {
    return (
      <main className="empty">
        <p className="eyebrow">Administration</p>
        <h1>Vérification de la session…</h1>
      </main>
    )
  }

  if (!admin) return null

  const initials = admin.displayName
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  const disconnect = async () => {
    await logout()
    go('home')
  }

  return (
    <div className="admin">
      <aside>
        <button className="wordmark" type="button" onClick={() => go('home')}>
          IFLEUR
        </button>
        <small>Administration</small>
        {tabs.map((entry) => (
          <button
            key={entry}
            type="button"
            className={tab === entry ? 'active' : ''}
            onClick={() => setTab(entry)}
          >
            <span>{entry}</span>
            {entry === 'Devis' && newQuotes > 0 && <span className="adminNavBadge">{newQuotes}</span>}
          </button>
        ))}
        <button className="logout" type="button" onClick={() => void disconnect()}>
          Déconnexion
        </button>
      </aside>
      <main>
        <header>
          <div>
            <p className="eyebrow">Espace de gestion</p>
            <h1>{tab}</h1>
          </div>
          <div className="adminUser">
            <div className="avatar">{initials || 'IF'}</div>
            <span>{admin.displayName}</span>
          </div>
        </header>
        {tab === 'Tableau de bord' && <Dashboard openTab={setTab} />}
        {tab === 'Produits' && <ProductPanel />}
        {tab === 'Catégories' && <CategoryPanel />}
        {tab === 'Médias' && <MediaPanel />}
        {tab === 'Galerie' && <GalleryPanel />}
        {tab === 'FAQ' && <FaqPanel />}
        {tab === 'Contact' && <ContactOptionsPanel />}
        {/* NOUVEAU : page dédiée à la gestion des prix par prestation */}
        {tab === 'Prestations' && <ContactServicesPanel />}
        {tab === 'Pages' && <ContentPagesPanel />}
        {tab === 'Livraison' && <DeliveryPanel />}
        {tab === 'Commandes' && <OrdersPanel />}
        {tab === 'Devis' && <QuotesPanel />}
        {tab === 'Réglages' && <SettingsPanel />}
      </main>
    </div>
  )
}
