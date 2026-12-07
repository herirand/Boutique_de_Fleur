// MODIFIÉ : confirmation réelle et consultation d'une commande par référence.
import { useState } from "react"
import type { ApiOrder } from "@/api/types"
import type { Page } from "@/types"
import { formatPrice } from "@/data/format"
import { apiErrorMessage, apiFetch } from "@/lib/api"

const statusLabels: Record<ApiOrder["status"], string> = {
  pending: "En attente",
  confirmed: "Confirmée",
  preparing: "En préparation",
  delivered: "Livrée",
  cancelled: "Annulée",
}

export default function Confirmation({
  order,
  go,
}: {
  order: ApiOrder | null
  go: (p: Page) => void
}) {
  const [orderNumber, setOrderNumber] = useState("")
  const [email, setEmail] = useState("")
  const [lookup, setLookup] = useState<ApiOrder | null>(null)
  const [showLookup, setShowLookup] = useState(false)
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)
  const current = showLookup ? lookup : (lookup ?? order)

  const submitLookup = async (event: React.FormEvent) => {
    event.preventDefault()
    setLoading(true)
    setError("")
    try {
      const found = await apiFetch<ApiOrder>("/orders/lookup", {
        method: "POST",
        auth: false,
        body: { orderNumber, email },
      })
      setLookup(found)
      setShowLookup(true)
    } catch (caught) {
      setError(apiErrorMessage(caught))
    } finally {
      setLoading(false)
    }
  }

  if (!current) {
    return (
      <main className="confirmation">
        <div className="check">✓</div>
        <p className="eyebrow">Suivi de commande</p>
        <h1>
          <span className="block">Retrouvez votre</span>
          <span className="block">commande.</span>
        </h1>
        <p>
          Saisissez la référence reçue après votre commande et l’adresse e-mail
          utilisée.
        </p>
        <form className="lookupForm" onSubmit={submitLookup}>
          <label>
            Référence
            <input
              required
              value={orderNumber}
              onChange={(event) => setOrderNumber(event.target.value)}
              placeholder="IF-20261202-00001"
            />
          </label>
          <label>
            E-mail
            <input
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>
          {error && <p className="formError">{error}</p>}
          <button className="button dark" disabled={loading}>
            {loading ? "Recherche…" : "Voir ma commande"}
          </button>
        </form>
        <button className="textLink" onClick={() => go("home")}>
          ← Retour à la boutique
        </button>
      </main>
    )
  }

  return (
    <main className="confirmation">
      <div className="check">✓</div>
      <p className="eyebrow">Commande enregistrée</p>
      <h1>
        <span className="block">Merci, votre commande</span>
        <span className="block">est bien reçue.</span>
      </h1>
      <p>
        Une confirmation est préparée pour {current.customerEmail}. L’atelier
        vous contacte pour la suite.
      </p>
      <div className="orderRef">
        <span>Référence</span>
        <strong>{current.orderNumber}</strong>
        <span>Statut</span>
        <strong>{statusLabels[current.status]}</strong>
        <span>Total</span>
        <strong>{formatPrice(current.totalAriary)}</strong>
      </div>
      {/* NOUVEAU : articles de la commande avec choix Couleur / Forme si présents. */}
      {current.items.length > 0 && (
        <div className="orderItems">
          {current.items.map((item) => (
            <div key={item.id} className="orderItem">
              <strong>{item.productName}</strong>
              <small>
                {item.variantLabel}
                {item.colorChoice ? ` · ${item.colorChoice}` : ""}
                {item.shapeChoice ? ` · ${item.shapeChoice}` : ""}
                {` · ${item.quantity} × ${formatPrice(item.unitPriceAriary)}`}
              </small>
              {/* NOUVEAU : message de carte associé à l'article. */}
              {item.cardMessage && <small className="orderItemCard">Carte : « {item.cardMessage} »</small>}
            </div>
          ))}
        </div>
      )}
      <div className="actions">
        <button className="button dark" onClick={() => go("home")}>
          Retourner à la boutique
        </button>
        <button
          className="textLink"
          onClick={() => {
            setLookup(null)
            setShowLookup(true)
            setError("")
          }}
        >
          Suivre une autre commande
        </button>
      </div>
    </main>
  )
}
