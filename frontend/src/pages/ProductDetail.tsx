// MODIFIÉ : fiche produit style main — Couleur/Forme + quantité, sans sélecteur Variante.
import { useMemo, useState } from "react"
import type { ApiProduct } from "@/api/types"
import type { Page } from "@/types"
import type { NewCartLine } from "@/context/CartContext"
import { useShop } from "@/context/ShopContext"
import { formatPrice } from "@/data/format"
import {
  primaryVariant,
  productDetailLabel,
  productImages,
} from "@/lib/catalog"
import { mediaUrl } from "@/lib/media"

// NOUVEAU : libellés exacts de repli si bootstrap ne fournit pas productChoices.
const FALLBACK_COLORS = [
  "Chaudes (ocre / jaune / orange)",
  "Froides (violet / bleu)",
  "Mélangées (chaud et froid)",
  "Neutres (rose / blanc)",
]
const FALLBACK_SHAPES = ["Rond", "Structuré", "Piqué sur mousse"]

export default function ProductDetail({
  product,
  add,
  go,
}: {
  product: ApiProduct
  add: (item: NewCartLine, quantity: number) => void
  go: (p: Page) => void
}) {
  const { data } = useShop()
  const photos = useMemo(() => productImages(product), [product])
  const [main, setMain] = useState(photos[0] ?? "")
  const [quantity, setQuantity] = useState(1)
  // MODIFIÉ : plus de sélecteur Variante — variante principale automatique (panier/stock).
  const variant = primaryVariant(product) ?? product.variants[0]
  // MODIFIÉ : les plantes n'ont pas de sélecteurs Couleur / Forme.
  const showChoices = product.category.slug !== "plantes"
  // MODIFIÉ : les tiges n'ont pas de sélecteur Forme.
  const showShape = showChoices && product.category.slug !== "tiges"
  // MODIFIÉ : priorité aux options du produit, puis globales, puis repli local.
  // Un tableau vide sur le produit est intentionnel : on ne retombe pas sur les globales.
  const colorOptions = !showChoices
    ? []
    : product.choices
      ? product.choices.colors
      : data?.productChoices?.colors?.length
        ? data.productChoices.colors.map((entry) => entry.labelFr)
        : FALLBACK_COLORS
  const shapeOptions = !showShape
    ? []
    : product.choices
      ? product.choices.shapes
      : data?.productChoices?.shapes?.length
        ? data.productChoices.shapes.map((entry) => entry.labelFr)
        : FALLBACK_SHAPES
  // NOUVEAU : choix préremplis avec la première option de chaque liste.
  const [color, setColor] = useState(colorOptions[0] ?? "")
  const [shape, setShape] = useState(shapeOptions[0] ?? "")
  // NOUVEAU : option carte personnalisée, uniquement pour les bouquets.
  const [hasCard, setHasCard] = useState(false)
  const [cardMessage, setCardMessage] = useState("")
  const [cardError, setCardError] = useState("")
  const isBouquet = product.category.slug === "bouquets"

  const addToCart = () => {
    if (!variant) return
    // NOUVEAU : validation du message carte (bouquet + option cochée + message vide).
    const trimmedCardMessage = cardMessage.trim()
    if (isBouquet && hasCard && !trimmedCardMessage) {
      setCardError("Veuillez écrire un message pour la carte.")
      return
    }
    // NOUVEAU : détail enrichi — « Taille M · Chaudes (ocre / jaune / orange) · Rond ».
    const detail = [productDetailLabel(product, variant), color, shape]
      .filter(Boolean)
      .join(" · ")
    add(
      {
        productId: product.id,
        variantId: variant.id,
        // MODIFIÉ : aucun choix Couleur / Forme pour les plantes, pas de Forme pour les tiges.
        colorChoice: showChoices ? color : undefined,
        shapeChoice: showShape ? shape : undefined,
        // NOUVEAU : message carte envoyé uniquement pour un bouquet avec option active.
        cardMessage: isBouquet && hasCard ? trimmedCardMessage : undefined,
        name: product.nameFr,
        detail,
        priceAriary: variant.priceAriary,
        image: photos[0] ?? "",
        stockQuantity: variant.stockQuantity,
      },
      quantity,
    )
  }

  return (
    <main className="productDetail">
      <nav className="detailBreadcrumb" aria-label="Fil d'Ariane">
        <button onClick={() => go("produits")}>La boutique</button>
        <span>›</span>
        <span>{product.nameFr}</span>
      </nav>

      <div className="detailLayout">
        <div className="detailGallery">
          <div className="detailMain">
            {main ? (
              <img src={mediaUrl(main)} alt={product.nameFr} />
            ) : (
              <div className="productImageFallback" aria-hidden="true" />
            )}
          </div>
          <div className="detailThumbs">
            {photos.map((photo, index) => (
              <button
                key={`${photo}-${index}`}
                className={main === photo ? "active" : ""}
                onClick={() => setMain(photo)}
                aria-label={`Photo ${index + 1} de ${product.nameFr}`}
              >
                <img src={mediaUrl(photo)} alt="" loading="lazy" decoding="async" />
              </button>
            ))}
          </div>
        </div>

        <div className="detailInfo">
          <p className="eyebrow">{product.category.labelFr}</p>
          <h2>{product.nameFr}</h2>
          <strong className="detailPrice">
            {formatPrice(variant?.priceAriary ?? 0)}
          </strong>
          <p className="detailNote">{product.descriptionFr}</p>
          <p className="detailDelivery">
            Livraison par coursier uniquement dans les zones de livraison de
            l’atelier.
          </p>

          {/* NOUVEAU : sélecteur Variété — même libellés que ProductCard. */}
          {colorOptions.length > 0 && (
            <label>
              Variété
              <select value={color} onChange={(event) => setColor(event.target.value)}>
                {colorOptions.map((label) => (
                  <option key={label} value={label}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          )}
          {/* NOUVEAU : sélecteur Forme — même libellés que ProductCard. */}
          {shapeOptions.length > 0 && (
            <label>
              Forme
              <select value={shape} onChange={(event) => setShape(event.target.value)}>
                {shapeOptions.map((label) => (
                  <option key={label} value={label}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          )}
          {/* NOUVEAU : option carte personnalisée, uniquement pour les bouquets. */}
          {isBouquet && (
            <div className="detailCardOption">
              <label className="cardToggle">
                <input
                  type="checkbox"
                  checked={hasCard}
                  onChange={(event) => {
                    setHasCard(event.target.checked)
                    if (!event.target.checked) setCardError("")
                  }}
                />
                <span>Ajouter une carte</span>
              </label>
              {hasCard && (
                <div className="cardMessageField">
                  <textarea
                    rows={3}
                    maxLength={300}
                    value={cardMessage}
                    onChange={(event) => {
                      setCardMessage(event.target.value)
                      if (cardError) setCardError("")
                    }}
                    placeholder="Message à écrire sur la carte…"
                    aria-label="Message à écrire sur la carte"
                  />
                  <div className="cardMessageCount">{cardMessage.length}/300</div>
                  {cardError && <p className="fieldError">{cardError}</p>}
                </div>
              )}
            </div>
          )}
          {/* MODIFIÉ : section Variante retirée — absente du design main */}
          <label>
            Quantité
            <input
              type="number"
              min={1}
              max={variant?.stockQuantity ?? undefined}
              value={quantity}
              onChange={(event) =>
                setQuantity(Math.max(1, Number(event.target.value) || 1))
              }
            />
          </label>

          <button className="addButton" onClick={addToCart} disabled={!variant}>
            Ajouter au panier <span>+</span>
          </button>
        </div>
      </div>
    </main>
  )
}
