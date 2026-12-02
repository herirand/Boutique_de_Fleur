// NOUVEAU : tableau de bord alimenté par les commandes, devis et produits réels.
import type { ApiOrder, ApiQuote } from '@/api/types'
import { useShop } from '@/context/ShopContext'
import { adminDate, adminMoney, AdminLoading, AdminNotice, useAdminList } from './shared'

export function Dashboard({ openTab }: { openTab: (tab: string) => void }) {
  const { data } = useShop()
  const orders = useAdminList<ApiOrder>('/admin/orders')
  const quotes = useAdminList<ApiQuote>('/admin/quotes')

  if (!data) return <AdminLoading />
  const activeProducts = data.products.filter((product) => product.isActive)
  const pendingOrders = orders.items.filter((order) =>
    ['pending', 'confirmed', 'preparing'].includes(order.status),
  )
  const newQuotes = quotes.items.filter((quote) => quote.status === 'new')
  const recentOrders = orders.items.slice(0, 4)
  const recentQuotes = quotes.items.slice(0, 4)

  return (
    <div className="adminStack">
      {(orders.error || quotes.error) && (
        <AdminNotice>{orders.error || quotes.error}</AdminNotice>
      )}
      <div className="stats">
        <article>
          <span>Produits</span>
          <strong>{data.products.length}</strong>
          <small>{activeProducts.length} publiés</small>
        </article>
        <article>
          <span>Commandes</span>
          <strong>{orders.items.length}</strong>
          <small>{pendingOrders.length} à traiter</small>
        </article>
        <article>
          <span>Devis</span>
          <strong>{quotes.items.length}</strong>
          <small>{newQuotes.length} nouvelles demandes</small>
        </article>
        <article>
          <span>Saison</span>
          <strong>{data.seasonal.length}</strong>
          <small>produits en avant</small>
        </article>
      </div>

      <section className="adminCard">
        <div className="adminCardHead">
          <div>
            <p className="eyebrow">Dernières activités</p>
            <h2>Commandes récentes</h2>
          </div>
          <button className="button ghost" type="button" onClick={() => openTab('Commandes')}>
            Voir tout
          </button>
        </div>
        {orders.loading ? (
          <AdminLoading />
        ) : recentOrders.length === 0 ? (
          <AdminNotice tone="muted">Aucune commande.</AdminNotice>
        ) : (
          <div className="adminDataTable">
            <div className="adminDataTableHead">
              <span>Référence</span>
              <span>Client</span>
              <span>Total</span>
              <span>Date</span>
            </div>
            {recentOrders.map((order) => (
              <article key={order.id}>
                <span>{order.orderNumber}</span>
                <span>
                  {order.customerFirstName} {order.customerLastName}
                </span>
                <span>{adminMoney(order.totalAriary)}</span>
                <span>{adminDate(order.createdAt)}</span>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="adminCard">
        <div className="adminCardHead">
          <div>
            <p className="eyebrow">Demandes</p>
            <h2>Devis récents</h2>
          </div>
          <button className="button ghost" type="button" onClick={() => openTab('Devis')}>
            Voir tout
          </button>
        </div>
        {quotes.loading ? (
          <AdminLoading />
        ) : recentQuotes.length === 0 ? (
          <AdminNotice tone="muted">Aucune demande de devis.</AdminNotice>
        ) : (
          <div className="adminDataTable">
            <div className="adminDataTableHead">
              <span>Référence</span>
              <span>Client</span>
              <span>Projet</span>
              <span>Date</span>
            </div>
            {recentQuotes.map((quote) => (
              <article key={quote.id}>
                <span>{quote.reference}</span>
                <span>{quote.customerName}</span>
                <span>{quote.eventType ?? 'Projet floral'}</span>
                <span>{adminDate(quote.createdAt)}</span>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
