// MODIFIÉ : page Produits alimentée par l'API, formulaire sur mesure réel.
import { useState } from "react"
import type { ApiProduct, ApiQuote } from "@/api/types"
import type { Page } from "@/types"
import type { NewCartLine } from "@/context/CartContext"
import { useShop } from "@/context/ShopContext"
import { formatPrice } from "@/data/format"
import { apiErrorMessage, apiFetch } from "@/lib/api"
import { primaryImage } from "@/lib/catalog"
import ProductCard from "@/components/ProductCard"

type SurMesureForm = {
  firstName: string
  lastName: string
  email: string
  phone: string
  budget: string
  message: string
}

const emptyForm: SurMesureForm = {
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  budget: "",
  message: "",
}

export default function Products({
  add,
  go,
  openDetail,
}: {
  add: (item: NewCartLine, quantity: number) => void
  go: (p: Page) => void
  openDetail: (product: ApiProduct) => void
}) {
  const { data } = useShop()
  const [form, setForm] = useState<SurMesureForm>(emptyForm)
  const [sending, setSending] = useState(false)
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(
    null,
  )

  if (!data) return null

  const byCategory = (slug: string) =>
    data.products.filter(
      (product) => product.isActive && product.category.slug === slug,
    )
  const bouquets = byCategory("bouquets")
  const tiges = byCategory("tiges")
  const plantes = byCategory("plantes")
  const surMesurePhoto = data.gallery.home_preview[0] ?? data.gallery.hero[0]

  const update = (key: keyof SurMesureForm, value: string) =>
    setForm((current) => ({ ...current, [key]: value }))

  const submitSurMesure = async (event: React.FormEvent) => {
    event.preventDefault()
    setSending(true)
    setFeedback(null)
    try {
      const quote = await apiFetch<ApiQuote>("/quotes", {
        method: "POST",
        auth: false,
        body: {
          customerName: `${form.firstName} ${form.lastName}`.trim(),
          email: form.email,
          phone: form.phone,
          eventType: "Commande spéciale",
          budget: form.budget || null,
          message: form.message,
          services: [],
          consent: true,
        },
      })
      setForm(emptyForm)
      setFeedback({
        type: "success",
        text: `Demande envoyée. Référence ${quote.reference}.`,
      })
    } catch (caught) {
      setFeedback({ type: "error", text: apiErrorMessage(caught) })
    } finally {
      setSending(false)
    }
  }

  return (
    <main className="produitsPage">
      <section className="shopSection !bg-[#eee8dc] md:!px-[3.25vw] md:!pt-28 md:!pb-16">
        <div className="sectionIntro !mb-16">
          <p className="eyebrow">La boutique</p>
          <h2>Produits</h2>
          <p>
            Compositions libres, tiges rares et plantes vivantes, préparées à
            l’atelier. Pour une pièce unique dessinée avec nous, remplissez le
            formulaire « Sur mesure » dans la rubrique Bouquets.
          </p>
        </div>
      </section>

      <section
        className="shopSection shopAnchor !bg-[#eee8dc] md:!px-[3.25vw] md:!pt-14 md:!pb-14"
        id="bouquets"
      >
        <div className="sectionIntro !mb-16">
          <p className="eyebrow">La boutique</p>
          <h2>Bouquets</h2>
          <p>
            Composés librement à partir des plus belles fleurs disponibles ce
            matin.
          </p>
        </div>
        <div className="grid grid-cols-2 items-stretch gap-5 md:grid-cols-4">
          {bouquets.map((product, index) => (
            <ProductCard
              product={product}
              index={index}
              add={add}
              onOpen={openDetail}
              key={product.id}
            />
          ))}
        </div>

        <div className="surMesureBlock">
          <div className="surMesurePhoto">
            {surMesurePhoto && (
              <img
                src={surMesurePhoto.media.storagePath}
                alt={surMesurePhoto.media.altFr ?? "Composition sur mesure de l'atelier"}
              />
            )}
          </div>
          <form className="surMesureForm" onSubmit={submitSurMesure}>
            <h3>Commande spéciale</h3>
            <p>
              Recréée ensemble selon vos envies, à partir de{" "}
              {formatPrice(data.settings.surMesureMinAriary)}. Décrivez votre idée,
              nous revenons vers vous avec un devis.
            </p>
            <div className="fieldGrid">
              <label>
                Nom
                <input
                  required
                  value={form.lastName}
                  onChange={(event) => update("lastName", event.target.value)}
                />
              </label>
              <label>
                Prénom
                <input
                  required
                  value={form.firstName}
                  onChange={(event) => update("firstName", event.target.value)}
                />
              </label>
              <label className="wide">
                E-mail
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(event) => update("email", event.target.value)}
                />
              </label>
              <label className="wide">
                Téléphone
                <input
                  required
                  value={form.phone}
                  onChange={(event) => update("phone", event.target.value)}
                />
              </label>
              <label className="wide">
                Message
                <textarea
                  rows={3}
                  required
                  value={form.message}
                  onChange={(event) => update("message", event.target.value)}
                />
              </label>
              <label>
                Budget <small>indicatif</small>
                <input
                  value={form.budget}
                  onChange={(event) => update("budget", event.target.value)}
                />
              </label>
            </div>
            {feedback && (
              <p className={feedback.type === "success" ? "formSuccess" : "formError"}>
                {feedback.text}
              </p>
            )}
            <button className="button dark" disabled={sending}>
              {sending ? "Envoi…" : "Envoyer"}
            </button>
          </form>
        </div>
      </section>

      <section
        className="shopSection shopAnchor !bg-[#eee8dc] md:!px-[3.25vw] md:!pt-14 md:!pb-14"
        id="tiges"
      >
        <div className="sectionIntro !mb-16">
          <p className="eyebrow">La boutique</p>
          <h2>Tiges</h2>
          <p>
            Tiges coupées rares, détaillées à l’unité pour vos propres
            compositions.
          </p>
        </div>
        <div className="grid grid-cols-2 items-stretch gap-5 md:grid-cols-4">
          {tiges.map((product, index) => (
            <ProductCard
              product={product}
              index={index}
              add={add}
              onOpen={openDetail}
              key={product.id}
            />
          ))}
        </div>
      </section>

      <section
        className="shopSection shopAnchor !bg-[#eee8dc] md:!px-[3.25vw] md:!pt-14 md:!pb-14"
        id="plantes"
      >
        <div className="sectionIntro !mb-16">
          <p className="eyebrow">La boutique</p>
          <h2>Plantes</h2>
          <p>
            Plantes d’intérieur choisies, prêtes à trouver leur place chez vous.
          </p>
        </div>
        <div className="grid grid-cols-2 items-stretch gap-5 md:grid-cols-4">
          {plantes.map((product, index) => (
            <ProductCard
              product={product}
              index={index}
              add={add}
              onOpen={openDetail}
              key={product.id}
            />
          ))}
        </div>
      </section>
    </main>
  )
}
