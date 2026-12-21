// NOUVEAU : page de suivi des commandes en cours par e-mail, référence facultative.
import { useState } from "react"
import type { ApiCustomerOrder } from "@/api/types"
import type { Page } from "@/types"
import { useShop } from "@/context/ShopContext"
import CopyButton from "@/components/CopyButton"
import MvolaPaymentInfo from "@/components/MvolaPaymentInfo"
import { formatPrice } from "@/data/format"
import { apiErrorMessage, apiFetch } from "@/lib/api"
import {
  orderStatusLabels,
  paymentMethodLabel,
  paymentStatusLabels,
} from "@/lib/orders"

function formatDate(value: string): string {
  return new Date(value).toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  })
}

export default function TrackOrder({ go }: { go: (p: Page) => void }) {
  const { data } = useShop()
  const [email, setEmail] = useState("")
  const [orderNumber, setOrderNumber] = useState("")
  const [orders, setOrders] = useState<ApiCustomerOrder[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setLoading(true)
    setError("")
    setOrders(null)
    try {
      const found = await apiFetch<ApiCustomerOrder[]>("/orders/my-orders", {
        method: "POST",
        auth: false,
        body: {
          email,
          orderNumber: orderNumber.trim() || undefined,
        },
      })
      setOrders(found)
    } catch (caught) {
      setError(apiErrorMessage(caught))
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="trackOrder">
      <div className="pageTitle">
        <p className="eyebrow">Suivi de commande</p>
        <h1>Retrouver mes commandes</h1>
        <p>
          Entrez simplement l’adresse e-mail utilisée lors de votre achat. La
          référence est facultative et permet seulement d’affiner la recherche.
        </p>
      </div>

      <form className="trackForm" onSubmit={submit}>
        <label>
          E-mail
          <input
            type="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="camille@exemple.fr"
          />
        </label>
        <label>
          Référence (facultatif)
          <input
            value={orderNumber}
            onChange={(event) => setOrderNumber(event.target.value)}
            placeholder="IF-20261202-00001"
          />
        </label>
        {error && <p className="formError">{error}</p>}
        <div className="trackActions">
          <button className="button dark" disabled={loading}>
            {loading ? "Recherche…" : "Voir mes commandes"}
          </button>
          <button
            type="button"
            className="textLink"
            onClick={() => go("home")}
          >
            ← Retour à la boutique
          </button>
        </div>
      </form>

      {orders && orders.length === 0 && (
        <div className="trackEmpty">
          <b>Aucune commande en cours</b>
          <p>
            Aucune commande non livrée n’est associée à cette adresse e-mail.
            Si votre commande est déjà livrée ou annulée, elle n’apparaît plus
            ici.
          </p>
        </div>
      )}

      {orders && orders.length > 0 && (
        <div className="trackResults">
          <h2>
            {orders.length} commande{orders.length > 1 ? "s" : ""} en cours
          </h2>
          {orders.map((order) => (
            <article className="trackCard" key={order.orderNumber}>
              <header>
                <div>
                  <span className="trackLabel">Référence</span>
                  <strong className="orderRefValue">
                    {order.orderNumber}
                    <CopyButton value={order.orderNumber} label="Copier" />
                  </strong>
                </div>
                <span className={`trackStatus trackStatus-${order.status}`}>
                  {orderStatusLabels[order.status]}
                </span>
              </header>
              <div className="trackMeta">
                <span>Commandée le {formatDate(order.createdAt)}</span>
                <span>
                  {paymentMethodLabel(order.paymentMethod)} ·{" "}
                  {paymentStatusLabels[order.paymentStatus]}
                </span>
                <strong>{formatPrice(order.totalAriary)}</strong>
              </div>
              {order.deliveryZoneName && (
                <p className="trackDelivery">
                  {order.deliveryMethod === "pickup"
                    ? "Retrait à l’atelier"
                    : `Livraison · ${order.deliveryZoneName}`}
                </p>
              )}
              {order.items.length > 0 && (
                <ul className="trackItems">
                  {order.items.map((item, index) => (
                    <li key={`${order.orderNumber}-${index}`}>
                      <div>
                        <b>{item.productName}</b>
                        <small>
                          {item.variantLabel}
                          {item.colorChoice ? ` · ${item.colorChoice}` : ""}
                          {item.shapeChoice ? ` · ${item.shapeChoice}` : ""}
                          {` · ${item.quantity} × ${formatPrice(item.unitPriceAriary)}`}
                        </small>
                        {item.cardMessage && (
                          <small className="orderItemCard">
                            Carte : « {item.cardMessage} »
                          </small>
                        )}
                      </div>
                      <strong>{formatPrice(item.lineTotalAriary)}</strong>
                    </li>
                  ))}
                </ul>
              )}
              {order.paymentMethod === "mvola" &&
                order.paymentStatus !== "paid" && (
                  <MvolaPaymentInfo
                    number={data?.settings.mvolaNumber}
                    name={data?.settings.mvolaName}
                    whatsappNumber={data?.settings.whatsappNumber}
                    reference={order.orderNumber}
                    badge="À régler"
                  />
                )}
            </article>
          ))}
        </div>
      )}
    </main>
  )
}
