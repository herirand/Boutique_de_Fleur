import { useEffect, useState } from "react"
import type { ApiQuote, ApiContactPriceOption, ApiContactService } from "@/api/types"
import { useShop } from "@/context/ShopContext"
import { apiErrorMessage, apiFetch } from "@/lib/api"

type QuoteForm = {
  customerName: string
  company: string
  email: string
  phone: string
  eventType: string
  eventDate: string
  location: string
  guestCount: string
  budget: string
  message: string
}

// NOUVEAU : une sélection porte un montant précis et sa quantité.
type ServiceSelection = {
  service: ApiContactService
  option: ApiContactPriceOption
  quantity: number
}

const emptyForm: QuoteForm = {
  customerName: "",
  company: "",
  email: "",
  phone: "",
  eventType: "",
  eventDate: "",
  location: "",
  guestCount: "",
  budget: "",
  message: "",
}

const MAX_QUANTITY = 99

export default function Contact({ initialEventType }: { initialEventType?: string }) {
  const { data } = useShop()
  const [form, setForm] = useState<QuoteForm>(emptyForm)
  const [files, setFiles] = useState<File[]>([])
  const [consent, setConsent] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState("")
  const [reference, setReference] = useState("")

  const [selections, setSelections] = useState<ServiceSelection[]>([])

  useEffect(() => {
    if (initialEventType) {
      setForm((current) => ({ ...current, eventType: initialEventType }))
    }
  }, [initialEventType])

  if (!data) return null

  const update = (key: keyof QuoteForm, value: string | number) =>
    setForm((current) => ({ ...current, [key]: value }))

  const formatPrice = (price: number) => {
    const formatted = price.toLocaleString("fr-MG")
    return `${formatted} Ariary`
  }

  // NOUVEAU : quantité courante pour un montant donné.
  const quantityFor = (optionId: number) =>
    selections.find((s) => s.option.id === optionId)?.quantity ?? 0

  // NOUVEAU : ajoute, met à jour ou retire une ligne selon la quantité.
  const setOptionQuantity = (
    service: ApiContactService,
    option: ApiContactPriceOption,
    quantity: number,
  ) => {
    const qty = Math.max(0, Math.min(MAX_QUANTITY, quantity))
    setSelections((current) => {
      const index = current.findIndex((s) => s.option.id === option.id)
      if (qty === 0) {
        return index >= 0 ? current.filter((_, i) => i !== index) : current
      }
      if (index >= 0) {
        const next = [...current]
        next[index] = { service, option, quantity: qty }
        return next
      }
      return [...current, { service, option, quantity: qty }]
    })
  }

  const total = selections.reduce(
    (sum, s) => sum + s.option.priceAriary * s.quantity,
    0,
  )

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setSending(true)
    setError("")
    setReference("")
    try {
      const payload = new FormData()
      payload.append("customerName", form.customerName)
      if (form.company) payload.append("company", form.company)
      payload.append("email", form.email)
      payload.append("phone", form.phone)
      if (form.eventType) payload.append("eventType", form.eventType)
      if (form.eventDate) payload.append("eventDate", form.eventDate)
      if (form.location) payload.append("location", form.location)
      if (form.guestCount) payload.append("guestCount", form.guestCount)
      if (form.budget) payload.append("budget", form.budget)
      payload.append("message", form.message)
      // MODIFIÉ : le consentement est requis par l'API.
      payload.append("consent", consent ? "true" : "false")
      // NOUVEAU : détail prestation + montant + quantité pour le devis.
      selections.forEach((s) => {
        payload.append(
          "services",
          `${s.service.labelFr} — ${formatPrice(s.option.priceAriary)} ×${s.quantity} = ${formatPrice(
            s.option.priceAriary * s.quantity,
          )}`,
        )
      })
      files.forEach((file) => payload.append("files", file))

      const quote = await apiFetch<ApiQuote>("/quotes", {
        method: "POST",
        auth: false,
        body: payload,
      })
      setForm(emptyForm)
      setFiles([])
      setConsent(false)
      setReference(quote.reference)
      setSelections([])
    } catch (caught) {
      setError(apiErrorMessage(caught))
    } finally {
      setSending(false)
    }
  }

  return (
    <main className="interior contactPage">
      <div className="editorialHead">
        <p className="eyebrow">Parlons de votre projet</p>
        <h1>
          <span className="block">Atelier floral contemporain</span>
          <span className="block">pour votre moment.</span>
        </h1>
        <p>
          Mariage, réception ou installation : racontez-nous votre projet.
          L’atelier revient vers vous avec une proposition adaptée.
        </p>
      </div>
      <div className="contactGrid">
        <aside>
          <h3>L’atelier</h3>
          <p>
            <span className="block">Atelier floral contemporain</span>
            {data.settings.whatsappNumber && (
              <span className="block">
                Téléphone :{" "}
                <a href={`tel:${data.settings.whatsappNumber.replace(/[^\d+]/g, "")}`}>
                  +261 38 25 591 29
                </a>
              </span>
            )}
            {data.settings.whatsappNumber && (
              <span className="block">
                WhatsApp :{" "}
                <a href={`https://wa.me/${data.settings.whatsappNumber.replace(/[^\d+]/g, "")}`}>
                  +33 7 83 54 34 41
                </a>
              </span>
            )}
            {data.settings.address && (
              <span className="block">
                Boutique : {data.settings.address}
              </span>
            )}
            {data.settings.email && (
              <span className="block">
                email : {data.settings.email}
              </span>
            )}
          </p>
          <h3>Horaires</h3>
          <p>{data.settings.hoursFr ?? "de 9h à 17h du lundi au samedi"}</p>
          <p>{data.settings.hoursFr ?? "Fermé le dimanche"}</p>
          <h3>Réseaux sociaux</h3>
          <p>
            {data.settings.instagram && (
              <a
                href={`https://instagram.com/${data.settings.instagram.replace(/^@/, "")}`}
                target="_blank"
                rel="noreferrer"
              >
                Instagram · {data.settings.instagram}
              </a>
            )}
            {data.settings.facebook && (
              <a
                href={data.settings.facebook}
                target="_blank"
                rel="noreferrer"
              >
                Facebook · {data.settings.facebook}
              </a>
            )}
          </p>
        </aside>
        <form className="quoteForm" onSubmit={submit}>
          <div className="step">
            <span>01</span>
            <h2>Coordonnées</h2>
          </div>
          <div className="fieldGrid">
            <label>
              Nom et prénom
              <input
                required
                value={form.customerName}
                onChange={(event) => update("customerName", event.target.value)}
              />
            </label>
            <label>
              Entreprise <small>facultatif</small>
              <input
                value={form.company}
                onChange={(event) => update("company", event.target.value)}
              />
            </label>
            <label>
              E-mail
              <input
                type="email"
                required
                value={form.email}
                onChange={(event) => update("email", event.target.value)}
              />
            </label>
            <label>
              Téléphone
              <input
                required
                value={form.phone}
                onChange={(event) => update("phone", event.target.value)}
              />
            </label>
          </div>
          <div className="step">
            <span>02</span>
            <h2>Votre projet</h2>
          </div>
          <div className="fieldGrid">
            <label>
              Type d'événement
              <select
                name="eventType"
                value={form.eventType}
                onChange={(event) => update("eventType", event.target.value)}
                required
              >
                <option value="" disabled>
                  Choisir un type d'événement
                </option>
                {data.contact.eventTypes.map((option) => (
                  <option key={option.id} value={option.labelFr}>
                    {option.labelFr}
                  </option>
                ))}
                {initialEventType &&
                  !data.contact.eventTypes.some(
                    (option) => option.labelFr === initialEventType,
                  ) && <option value={initialEventType}>{initialEventType}</option>}
              </select>
            </label>
            <label>
              Date
              <input
                type="date"
                required
                value={form.eventDate}
                onChange={(event) => update("eventDate", event.target.value)}
              />
            </label>
            <label className="wide">
              Lieu
              <input
                required
                value={form.location}
                onChange={(event) => update("location", event.target.value)}
              />
            </label>
            <label>
              Nombre d'invités
              <input
                type="number"
                min={0}
                required
                value={form.guestCount}
                onChange={(event) => update("guestCount", event.target.value)}
              />
            </label>
            <label>
              Budget estimé
              <input
                required
                value={form.budget}
                onChange={(event) => update("budget", event.target.value)}
              />
            </label>
            <div className="servicesSelector">
              <h4>Prestations recherchées</h4>
              <p className="servicesHint">
                Cochez un ou plusieurs montants, puis ajustez la quantité.
              </p>
              <div className="servicesGrid">
                {data.contact.services.map((service) => {
                  const options = service.priceOptions
                  return (
                    <div key={service.id} className="serviceCard">
                      <div className="serviceCardContent">
                        <h5 className="serviceCardName">{service.labelFr}</h5>
                        {options.length > 0 ? (
                          <div className="priceOptionList">
                            {options.map((option) => {
                              const qty = quantityFor(option.id)
                              return (
                                <div
                                  key={option.id}
                                  className={
                                    qty > 0
                                      ? "priceOptionRow selected"
                                      : "priceOptionRow"
                                  }
                                >
                                  <div className="priceOptionInfo">
                                    <span className="priceOptionAmount">
                                      {formatPrice(option.priceAriary)}
                                    </span>
                                    <span className="priceOptionUnit">
                                      par prestation
                                    </span>
                                  </div>
                                  <div className="priceOptionQty">
                                    <button
                                      type="button"
                                      aria-label="Diminuer la quantité"
                                      onClick={() =>
                                        setOptionQuantity(service, option, qty - 1)
                                      }
                                      disabled={qty === 0}
                                    >
                                      −
                                    </button>
                                    <input
                                      type="number"
                                      min={0}
                                      max={MAX_QUANTITY}
                                      value={qty}
                                      aria-label={`Quantité ${service.labelFr} ${formatPrice(option.priceAriary)}`}
                                      onChange={(event) =>
                                        setOptionQuantity(
                                          service,
                                          option,
                                          parseInt(event.target.value) || 0,
                                        )
                                      }
                                    />
                                    <button
                                      type="button"
                                      aria-label="Augmenter la quantité"
                                      onClick={() =>
                                        setOptionQuantity(service, option, qty + 1)
                                      }
                                      disabled={qty >= MAX_QUANTITY}
                                    >
                                      +
                                    </button>
                                  </div>
                                </div>
                              )
                            })}
                          </div>
                        ) : (
                          <p className="serviceCardEmpty">Prix sur demande</p>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
              {selections.length > 0 ? (
                <div className="selectionRecap">
                  <h4>Récapitulatif de votre sélection</h4>
                  <div className="recapItems">
                    {selections.map((s) => (
                      <div key={s.option.id} className="recapItem">
                        <span className="recapItemName">
                          {s.service.labelFr}
                          <small>
                            {formatPrice(s.option.priceAriary)} ×{s.quantity}
                          </small>
                        </span>
                        <span className="recapItemPrice">
                          {formatPrice(s.option.priceAriary * s.quantity)}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="recapTotal">
                    <span>Total estimé</span>
                    <strong>{formatPrice(total)}</strong>
                  </div>
                  <p className="recapNote">
                    Estimation indicative : l’atelier confirme le devis final.
                  </p>
                </div>
              ) : (
                <p className="emptyHint">
                  Sélectionnez un montant ci-dessus pour voir le total.
                </p>
              )}
            </div>
            <label className="wide">
              Décrivez votre projet
              <textarea
                rows={5}
                required
                value={form.message}
                onChange={(event) => update("message", event.target.value)}
              />
            </label>
            <label className="wide upload">
              Images d'inspiration <small>5 fichiers maximum</small>
              <input
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp,image/avif,image/gif,application/pdf"
                onChange={(event) =>
                  setFiles(
                    Array.from(event.target.files ?? []).slice(0, 5),
                  )
                }
              />
            </label>
          </div>
          <label className="consent">
            <input
              type="checkbox"
              checked={consent}
              onChange={(event) => setConsent(event.target.checked)}
              required
            />{" "}
            J’accepte que mes données soient utilisées pour répondre à cette
            demande.
          </label>
          {reference && (
            <p className="formSuccess">
              Demande envoyée. Référence {reference}. L’atelier vous répond
              rapidement.
            </p>
          )}
          {error && <p className="formError">{error}</p>}
          <button
            type="submit"
            className="button dark"
            disabled={sending}
          >
            {sending ? "Envoi…" : "Envoyer ma demande de devis"}
          </button>
        </form>
      </div>
    </main>
  )
}
