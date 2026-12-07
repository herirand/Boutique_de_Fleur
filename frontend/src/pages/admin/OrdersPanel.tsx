// NOUVEAU : suivi des commandes, statuts et paiements.
import { useMemo, useState } from 'react'
import type { ApiOrder, ApiOrderStatus, ApiPaymentStatus } from '@/api/types'
import { mediaUrl } from '@/lib/media'
import { apiErrorMessage, apiFetch } from '@/lib/api'
import {
  AdminEmpty,
  AdminLoading,
  AdminModal,
  AdminNotice,
  adminDate,
  adminMoney,
  useAdminList,
} from './shared'

const statusLabels: Record<ApiOrderStatus, string> = {
  pending: 'En attente',
  confirmed: 'Confirmée',
  preparing: 'En préparation',
  delivered: 'Livrée',
  cancelled: 'Annulée',
}

const paymentLabels: Record<ApiPaymentStatus, string> = {
  pending: 'En attente',
  paid: 'Payée',
  failed: 'Échouée',
  refunded: 'Remboursée',
}

export function OrdersPanel() {
  const { items, loading, error, reload } = useAdminList<ApiOrder>('/admin/orders')
  const [statusFilter, setStatusFilter] = useState<'all' | ApiOrderStatus>('all')
  const [search, setSearch] = useState('')
  const [detailId, setDetailId] = useState<number | null>(null)
  const [detail, setDetail] = useState<ApiOrder | null>(null)
  const [loadingDetail, setLoadingDetail] = useState(false)
  const [status, setStatus] = useState<ApiOrderStatus>('pending')
  const [note, setNote] = useState('')
  const [paymentStatus, setPaymentStatus] = useState<ApiPaymentStatus>('pending')
  const [paymentReference, setPaymentReference] = useState('')
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [failure, setFailure] = useState('')

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return items.filter((order) => {
      if (statusFilter !== 'all' && order.status !== statusFilter) return false
      if (!term) return true
      return [
        order.orderNumber,
        order.customerFirstName,
        order.customerLastName,
        order.customerEmail,
        order.customerPhone,
      ]
        .join(' ')
        .toLowerCase()
        .includes(term)
    })
  }, [items, search, statusFilter])

  const openOrder = async (id: number) => {
    setDetailId(id)
    setDetail(items.find((order) => order.id === id) ?? null)
    setLoadingDetail(true)
    setFailure('')
    try {
      const order = await apiFetch<ApiOrder>(`/admin/orders/${id}`)
      setDetail(order)
      setStatus(order.status)
      setPaymentStatus(order.paymentStatus)
      setPaymentReference(order.paymentReference ?? '')
      setNote('')
    } catch (caught) {
      setFailure(apiErrorMessage(caught))
    } finally {
      setLoadingDetail(false)
    }
  }

  const close = () => {
    setDetailId(null)
    setDetail(null)
    setFailure('')
    setFeedback('')
  }

  const updateStatus = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!detail) return
    setSaving(true)
    setFailure('')
    try {
      const order = await apiFetch<ApiOrder>(`/admin/orders/${detail.id}/status`, {
        method: 'PATCH',
        body: { status, note: note || undefined },
      })
      setDetail(order)
      setNote('')
      setFeedback('Statut mis à jour.')
      await reload()
    } catch (caught) {
      setFailure(apiErrorMessage(caught))
    } finally {
      setSaving(false)
    }
  }

  const updatePayment = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!detail) return
    setSaving(true)
    setFailure('')
    try {
      const order = await apiFetch<ApiOrder>(`/admin/orders/${detail.id}/payment`, {
        method: 'PATCH',
        body: {
          paymentStatus,
          paymentReference: paymentReference || undefined,
        },
      })
      setDetail(order)
      setFeedback('Paiement mis à jour.')
      await reload()
    } catch (caught) {
      setFailure(apiErrorMessage(caught))
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="adminCard">
      <div className="adminCardHead">
        <div>
          <p className="eyebrow">Activité</p>
          <h2>Commandes</h2>
        </div>
      </div>
      <div className="adminFilters">
        <input
          placeholder="Rechercher une référence, un client…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <select
          value={statusFilter}
          onChange={(event) =>
            setStatusFilter(event.target.value as 'all' | ApiOrderStatus)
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
      {error && <AdminNotice>{error}</AdminNotice>}
      {loading ? (
        <AdminLoading />
      ) : filtered.length === 0 ? (
        <AdminEmpty>Aucune commande.</AdminEmpty>
      ) : (
        <div className="adminDataTable">
          <div className="adminDataTableHead">
            <span>Référence</span>
            <span>Client</span>
            <span>Total</span>
            <span>Statut</span>
            <span>Actions</span>
          </div>
          {filtered.map((order) => (
            <article key={order.id}>
              <span>
                {order.orderNumber}
                <small className="adminSubline">{adminDate(order.createdAt)}</small>
              </span>
              <span>
                {order.customerFirstName} {order.customerLastName}
                <small className="adminSubline">{order.customerEmail}</small>
              </span>
              <span>{adminMoney(order.totalAriary)}</span>
              <span>
                <span className={order.status === 'cancelled' ? 'status muted' : 'status'}>
                  {statusLabels[order.status]}
                </span>
              </span>
              <span className="adminRowActions">
                <button type="button" onClick={() => void openOrder(order.id)}>
                  Ouvrir
                </button>
              </span>
            </article>
          ))}
        </div>
      )}

      {detailId !== null && (
        <AdminModal title={`Commande · ${detail?.orderNumber ?? ''}`} onClose={close} wide>
          {loadingDetail ? (
            <AdminLoading />
          ) : detail ? (
            <div className="adminDetail">
              <div className="adminDetailGrid">
                <div>
                  <small>Client</small>
                  <p>
                    {detail.customerFirstName} {detail.customerLastName}
                    <br />
                    {detail.customerEmail}
                    <br />
                    {detail.customerPhone}
                  </p>
                </div>
                <div>
                  <small>Réception</small>
                  <p>
                    {detail.recipientFirstName} {detail.recipientLastName}
                    <br />
                    {detail.recipientPhone}
                    <br />
                    {detail.deliveryMethod === 'pickup'
                      ? 'Retrait à l’atelier'
                      : [detail.deliveryAddress, detail.deliveryNeighborhoodName, detail.deliveryZoneName]
                          .filter(Boolean)
                          .join(', ')}
                  </p>
                </div>
                <div>
                  <small>Paiement</small>
                  <p>
                    {paymentLabels[detail.paymentStatus]}
                    <br />
                    {detail.paymentMethod ?? 'Mode non précisé'}
                    {detail.paymentReference ? ` · ${detail.paymentReference}` : ''}
                  </p>
                </div>
                <div>
                  <small>Total</small>
                  <p>
                    {adminMoney(detail.totalAriary)}
                    <br />
                    Livraison : {adminMoney(detail.deliveryFeeAriary)}
                  </p>
                </div>
              </div>
              {detail.note && (
                <div>
                  <small>Note client</small>
                  <p>{detail.note}</p>
                </div>
              )}
              <div className="adminOrderItems">
                {detail.items.map((item) => (
                  <article key={item.id}>
                    {item.imagePath ? (
                      <img src={mediaUrl(item.imagePath)} alt="" />
                    ) : (
                      <div className="cartImageFallback" aria-hidden="true" />
                    )}
                    <span>
                      {item.productName}
                      <small>
                        {item.variantLabel} · {item.quantity} × {adminMoney(item.unitPriceAriary)}
                        {/* NOUVEAU : choix Couleur / Forme de l'article de commande. */}
                        {(item.colorChoice || item.shapeChoice) &&
                          ` · ${[item.colorChoice, item.shapeChoice]
                            .filter(Boolean)
                            .join(" · ")}`}
                      </small>
                      {/* NOUVEAU : message de carte associé à l'article. */}
                      {item.cardMessage && <small className="adminOrderCard">Carte : « {item.cardMessage} »</small>}
                    </span>
                    <b>{adminMoney(item.lineTotalAriary)}</b>
                  </article>
                ))}
              </div>
              <div className="adminDetailForms">
                <form className="adminInlineForm" onSubmit={updateStatus}>
                  <h3>Statut de la commande</h3>
                  <select
                    value={status}
                    onChange={(event) => setStatus(event.target.value as ApiOrderStatus)}
                  >
                    {Object.entries(statusLabels).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                  <textarea
                    rows={3}
                    placeholder="Note interne (facultatif)"
                    value={note}
                    onChange={(event) => setNote(event.target.value)}
                  />
                  <button className="button dark" disabled={saving}>
                    Mettre à jour le statut
                  </button>
                </form>
                <form className="adminInlineForm" onSubmit={updatePayment}>
                  <h3>Paiement</h3>
                  <select
                    value={paymentStatus}
                    onChange={(event) =>
                      setPaymentStatus(event.target.value as ApiPaymentStatus)
                    }
                  >
                    {Object.entries(paymentLabels).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                  <input
                    placeholder="Référence de paiement"
                    value={paymentReference}
                    onChange={(event) => setPaymentReference(event.target.value)}
                  />
                  <button className="button dark" disabled={saving}>
                    Mettre à jour le paiement
                  </button>
                </form>
              </div>
              {feedback && <AdminNotice tone="success">{feedback}</AdminNotice>}
              {failure && <AdminNotice>{failure}</AdminNotice>}
              {detail.statusEvents && detail.statusEvents.length > 0 && (
                <div>
                  <small>Historique</small>
                  <ul className="adminTimeline">
                    {detail.statusEvents.map((event) => (
                      <li key={event.id}>
                        <b>{statusLabels[event.status]}</b> · {adminDate(event.createdAt)}
                        {event.note ? ` — ${event.note}` : ''}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <AdminEmpty>Commande introuvable.</AdminEmpty>
          )}
        </AdminModal>
      )}
    </section>
  )
}
