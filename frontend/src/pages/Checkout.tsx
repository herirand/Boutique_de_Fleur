// MODIFIÉ : commande réelle avec zones API, quantités et redirection confirmation.
import { useMemo, useState } from "react"
import type { ApiDeliveryMethod, ApiOrder } from "@/api/types"
import type { Page } from "@/types"
import { lineKey, useCart } from "@/context/CartContext"
import { useShop } from "@/context/ShopContext"
import { formatPrice } from "@/data/format"
import { apiErrorMessage, apiFetch } from "@/lib/api"

type CheckoutForm = {
  firstName: string
  lastName: string
  email: string
  phone: string
  recipientFirstName: string
  recipientLastName: string
  recipientPhone: string
  zone: string
  address: string
  postalCode: string
  city: string
  note: string
  paymentMethod: string
}

const emptyForm: CheckoutForm = {
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  recipientFirstName: "",
  recipientLastName: "",
  recipientPhone: "",
  zone: "",
  address: "",
  postalCode: "",
  city: "",
  note: "",
  paymentMethod: "mvola",
}

export default function Checkout({
  go,
  onOrderCreated,
}: {
  go: (p: Page) => void
  onOrderCreated: (order: ApiOrder) => void
}) {
  const { items, subtotal, setQuantity, removeItem, clear } = useCart()
  const { data } = useShop()
  const [method, setMethod] = useState<ApiDeliveryMethod>("delivery")
  const [form, setForm] = useState<CheckoutForm>(emptyForm)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState("")

  const selectedZone = useMemo(() => {
    if (!data || !form.zone) return null
    const [zoneId, neighborhoodId] = form.zone.split(":").map(Number)
    const zone = data.delivery.find((entry) => entry.id === zoneId) ?? null
    const neighborhood =
      zone?.neighborhoods.find((entry) => entry.id === neighborhoodId) ?? null
    return zone ? { zone, neighborhood } : null
  }, [data, form.zone])

  if (!data) return null

  if (!items.length) {
    return (
      <main className="empty">
        <p className="eyebrow">Votre sélection</p>
        <h1>Votre panier est vide.</h1>
        <p>
          Découvrez les créations du moment et composez votre commande au fil de
          la page.
        </p>
        <button className="button dark" onClick={() => go("produits")}>
          Découvrir les fleurs
        </button>
      </main>
    )
  }

  const deliveryFee = method === "delivery" ? selectedZone?.zone.feeAriary ?? 0 : 0
  const total = subtotal + deliveryFee
  const deliveryLabel =
    method === "pickup"
      ? "Retrait atelier"
      : !selectedZone
        ? "À sélectionner"
        : selectedZone.zone.feeAriary === null
          ? "À confirmer"
          : formatPrice(selectedZone.zone.feeAriary)

  const update = (key: keyof CheckoutForm, value: string) =>
    setForm((current) => ({ ...current, [key]: value }))

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setSending(true)
    setError("")
    try {
      const order = await apiFetch<ApiOrder>("/orders", {
        method: "POST",
        auth: false,
        body: {
          customer: {
            firstName: form.firstName,
            lastName: form.lastName,
            email: form.email,
            phone: form.phone,
          },
          recipient: {
            firstName: form.recipientFirstName,
            lastName: form.recipientLastName,
            phone: form.recipientPhone,
          },
          delivery: {
            method,
            zoneId: method === "delivery" ? selectedZone?.zone.id : undefined,
            neighborhoodId:
              method === "delivery" ? selectedZone?.neighborhood?.id : undefined,
            address: method === "delivery" ? form.address : undefined,
            postalCode: method === "delivery" ? form.postalCode || undefined : undefined,
            city: method === "delivery" ? form.city || undefined : undefined,
            note: form.note || undefined,
          },
          items: items.map((line) => ({
            variantId: line.variantId,
            quantity: line.quantity,
            // NOUVEAU : choix Couleur / Forme transmis au backend (optionnels).
            colorChoice: line.colorChoice || undefined,
            shapeChoice: line.shapeChoice || undefined,
            // NOUVEAU : message carte transmis au backend (optionnel).
            cardMessage: line.cardMessage || undefined,
          })),
          paymentMethod: form.paymentMethod,
        },
      })
      clear()
      onOrderCreated(order)
      go("confirmation")
    } catch (caught) {
      setError(apiErrorMessage(caught))
    } finally {
      setSending(false)
    }
  }

  return (
    <main className="checkout">
      <div className="pageTitle">
        <p className="eyebrow">Commande invitée · aucune création de compte</p>
        <h1>Finaliser votre commande</h1>
      </div>
      <form className="checkoutGrid" onSubmit={submit}>
        <section className="formPanel">
          <div className="step">
            <span>01</span>
            <h2>Vos coordonnées</h2>
          </div>
          <div className="fieldGrid">
            <label>
              Prénom
              <input
                required
                value={form.firstName}
                onChange={(event) => update("firstName", event.target.value)}
                placeholder="Camille"
              />
            </label>
            <label>
              Nom
              <input
                required
                value={form.lastName}
                onChange={(event) => update("lastName", event.target.value)}
                placeholder="Martin"
              />
            </label>
            <label className="wide">
              Adresse e-mail
              <input
                type="email"
                required
                value={form.email}
                onChange={(event) => update("email", event.target.value)}
                placeholder="camille@exemple.fr"
              />
            </label>
            <label className="wide">
              Téléphone
              <input
                required
                value={form.phone}
                onChange={(event) => update("phone", event.target.value)}
                placeholder="+261 34 00 000 00"
              />
            </label>
          </div>
          <div className="step">
            <span>02</span>
            <h2>Réception</h2>
          </div>
          <div className="delivery">
            <button
              type="button"
              className={method === "delivery" ? "active" : ""}
              onClick={() => setMethod("delivery")}
            >
              <b>Livraison</b>
              <small>Tarif selon le quartier sélectionné</small>
            </button>
            <button
              type="button"
              className={method === "pickup" ? "active" : ""}
              onClick={() => setMethod("pickup")}
            >
              <b>Retrait atelier</b>
              <small>
                {data.settings.pickupFree ? "Gratuit" : "Sur devis"} ·{" "}
                {data.settings.address}
              </small>
            </button>
          </div>
          <div className="fieldGrid">
            <label>
              Prénom du récepteur
              <input
                required
                value={form.recipientFirstName}
                onChange={(event) =>
                  update("recipientFirstName", event.target.value)
                }
                placeholder="Prénom de la personne qui reçoit"
              />
            </label>
            <label>
              Nom du récepteur
              <input
                required
                value={form.recipientLastName}
                onChange={(event) =>
                  update("recipientLastName", event.target.value)
                }
                placeholder="Nom de la personne qui reçoit"
              />
            </label>
            <label className="wide">
              Téléphone du récepteur
              <input
                required
                value={form.recipientPhone}
                onChange={(event) =>
                  update("recipientPhone", event.target.value)
                }
                placeholder="Numéro joignable à la livraison"
              />
            </label>
            {method === "delivery" && (
              <>
                <label className="wide">
                  Quartier ou ville
                  <select
                    required
                    value={form.zone}
                    onChange={(event) => update("zone", event.target.value)}
                  >
                    <option value="" disabled>
                      Sélectionner une zone de livraison
                    </option>
                    {data.delivery.map((zone) =>
                      zone.neighborhoods.length > 0 ? (
                        <optgroup label={zone.nameFr} key={zone.id}>
                          {zone.neighborhoods.map((neighborhood) => (
                            <option
                              key={neighborhood.id}
                              value={`${zone.id}:${neighborhood.id}`}
                            >
                              {neighborhood.name}
                            </option>
                          ))}
                        </optgroup>
                      ) : (
                        <option key={zone.id} value={`${zone.id}:`}>
                          {zone.nameFr}
                        </option>
                      ),
                    )}
                  </select>
                </label>
                <label className="wide">
                  Adresse
                  <input
                    required
                    value={form.address}
                    onChange={(event) => update("address", event.target.value)}
                    placeholder="Adresse de livraison"
                  />
                </label>
                <label>
                  Code postal
                  <input
                    value={form.postalCode}
                    onChange={(event) => update("postalCode", event.target.value)}
                    placeholder="00000"
                  />
                </label>
                <label>
                  Ville
                  <input
                    value={form.city}
                    onChange={(event) => update("city", event.target.value)}
                    placeholder="Ville"
                  />
                </label>
              </>
            )}
            <label className="wide">
              Note facultative
              <textarea
                value={form.note}
                onChange={(event) => update("note", event.target.value)}
                placeholder="Digicode, message ou précision…"
              />
            </label>
          </div>
          <div className="step">
            <span>03</span>
            <h2>Paiement</h2>
          </div>
          <label>
            Mode de paiement
            <select
              value={form.paymentMethod}
              onChange={(event) => update("paymentMethod", event.target.value)}
            >
              <option value="mvola">MVola</option>
              <option value="especes">Espèces à la livraison</option>
              <option value="virement">Virement bancaire</option>
            </select>
          </label>
          <div className="paymentNote">
            Le paiement est confirmé directement avec l’atelier. Aucun numéro de
            carte n’est collecté.
          </div>
          {error && <p className="formError">{error}</p>}
          <button className="button dark full" type="submit" disabled={sending}>
            {sending ? "Envoi…" : `Confirmer la commande ${formatPrice(total)}`}
          </button>
        </section>
        <aside className="summary">
          <h2>Votre sélection</h2>
          {items.map((line) => (
            // NOUVEAU : clé composite pour distinguer deux lignes même variante.
            <div className="cartLine" key={lineKey(line)}>
              {line.image ? (
                <img src={line.image} alt="" />
              ) : (
                <div className="cartImageFallback" aria-hidden="true" />
              )}
              <div>
                <h3>{line.name}</h3>
                <small>{line.detail}</small>
                {/* NOUVEAU : choix Couleur / Forme de la ligne, sous le détail. */}
                {(line.colorChoice || line.shapeChoice) && (
                  <small className="cartChoices">
                    {[line.colorChoice, line.shapeChoice]
                      .filter(Boolean)
                      .join(" · ")}
                  </small>
                )}
                {/* NOUVEAU : message de carte associé à cette ligne. */}
                {line.cardMessage && <small className="cartCardMessage">Carte : « {line.cardMessage} »</small>}
                <div className="qty">
                  <button
                    type="button"
                    onClick={() => setQuantity(lineKey(line), line.quantity - 1)}
                    aria-label="Diminuer la quantité"
                  >
                    −
                  </button>
                  <span>{line.quantity}</span>
                  <button
                    type="button"
                    onClick={() => setQuantity(lineKey(line), line.quantity + 1)}
                    aria-label="Augmenter la quantité"
                  >
                    +
                  </button>
                </div>
              </div>
              <strong>{formatPrice(line.priceAriary * line.quantity)}</strong>
              <button
                type="button"
                className="remove"
                // NOUVEAU : retrait par clé composite (pas par variante seule).
                onClick={() => removeItem(lineKey(line))}
              >
                Retirer
              </button>
            </div>
          ))}
          <div className="totals">
            <p>
              <span>Sous-total</span>
              <b>{formatPrice(subtotal)}</b>
            </p>
            <p>
              <span>Livraison</span>
              <b>{deliveryLabel}</b>
            </p>
            <p className="grand">
              <span>Total</span>
              <b>{formatPrice(total)}</b>
            </p>
          </div>
          <button
            type="button"
            className="textLink"
            onClick={() => go("produits")}
          >
            ← Continuer mes achats
          </button>
        </aside>
      </form>
    </main>
  )
}
