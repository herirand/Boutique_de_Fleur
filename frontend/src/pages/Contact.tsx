// MODIFIÉ : formulaire de devis réel avec pièces jointes et coordonnées API.
import { useEffect, useState } from "react"
import type { ApiQuote } from "@/api/types"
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
  service: string
  message: string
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
  service: "",
  message: "",
}

export default function Contact({ initialEventType }: { initialEventType?: string }) {
  const { data } = useShop()
  const [form, setForm] = useState<QuoteForm>(emptyForm)
  const [files, setFiles] = useState<File[]>([])
  const [consent, setConsent] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState("")
  const [reference, setReference] = useState("")

  useEffect(() => {
    if (initialEventType) {
      setForm((current) => ({ ...current, eventType: initialEventType }))
    }
  }, [initialEventType])

  if (!data) return null

  const update = (key: keyof QuoteForm, value: string) =>
    setForm((current) => ({ ...current, [key]: value }))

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
      if (form.service) payload.append("services", form.service)
      payload.append("message", form.message)
      payload.append("consent", String(consent))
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
    } catch (caught) {
      setError(apiErrorMessage(caught))
    } finally {
      setSending(false)
    }
  }

  const whatsapp = data.settings.whatsappNumber?.replace(/[^\d+]/g, "")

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
              Type d’événement
              <select
                name="eventType"
                value={form.eventType}
                onChange={(event) => update("eventType", event.target.value)}
                required
              >
                <option value="" disabled>
                  Choisir un type d’événement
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
                value={form.eventDate}
                onChange={(event) => update("eventDate", event.target.value)}
              />
            </label>
            <label className="wide">
              Lieu
              <input
                value={form.location}
                onChange={(event) => update("location", event.target.value)}
              />
            </label>
            <label>
              Nombre d’invités <small>facultatif</small>
              <input
                type="number"
                min={0}
                value={form.guestCount}
                onChange={(event) => update("guestCount", event.target.value)}
              />
            </label>
            <label>
              Budget estimé <small>facultatif</small>
              <input
                value={form.budget}
                onChange={(event) => update("budget", event.target.value)}
              />
            </label>
            <label className="wide">
              Prestations recherchées
              <select
                name="services"
                value={form.service}
                onChange={(event) => update("service", event.target.value)}
              >
                <option value="">Choisir une prestation</option>
                {data.contact.services.map((option) => (
                  <option key={option.id} value={option.labelFr}>
                    {option.labelFr}
                  </option>
                ))}
              </select>
            </label>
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
              Images d’inspiration <small>5 fichiers maximum</small>
              <input
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp,image/avif,image/gif,application/pdf"
                onChange={(event) =>
                  setFiles(Array.from(event.target.files ?? []).slice(0, 5))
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
          <button type="submit" className="button dark" disabled={sending}>
            {sending ? "Envoi…" : "Envoyer ma demande de devis"}
          </button>
        </form>
      </div>
    </main>
  )
}
