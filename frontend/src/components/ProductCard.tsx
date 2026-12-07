// MODIFIÉ : carte produit style main — Couleur/Forme + quantité, sans sélecteur Variante.
import { useState } from "react"
import type { ApiProduct } from "@/api/types"
import type { NewCartLine } from "@/context/CartContext"
import { formatPrice } from "@/data/format"
import {
  primaryImage,
  primaryVariant,
  productCardTitle,
  productDetailLabel,
} from "@/lib/catalog"
import { mediaUrl } from "@/lib/media"
import { useShop } from "@/context/ShopContext"

// NOUVEAU : libellés exacts de repli si bootstrap ne fournit pas productChoices.
const FALLBACK_COLORS = [
  "Chaudes (ocre / jaune / orange)",
  "Froides (violet / bleu)",
  "Mélangées (chaud et froid)",
  "Neutres (rose / blanc)",
]
const FALLBACK_SHAPES = ["Rond", "Structuré", "Piqué sur mousse"]

const cardWrapperClasses = [
  "min-w-0",
  "md:[&_.productImage]:!h-[39vw] md:[&_.productImage]:!max-h-[600px]",
  "[&_.productImage]:!min-h-0 [&_.productImage]:bg-[#262620]",
  "[&_.productImage_img]:brightness-[.62] [&_.productImage_img]:saturate-[.72]",
  "[&_.productInfo]:!pt-5",
  "md:[&_.productInfo_h3]:!text-[25px]",
  "[&_.addButton]:!bg-transparent [&_.addButton:hover]:!bg-[#252522]",
  "h-full [&_.productCard]:flex [&_.productCard]:h-full [&_.productCard]:flex-col [&_.productInfo]:flex [&_.productInfo]:flex-col [&_.productInfo]:flex-1 [&_.addButton]:mt-auto",
].join(" ")

export default function ProductCard({
  product,
  index,
  add,
  onOpen,
  showDescription = true,
}: {
  product: ApiProduct
  index: number
  add: (item: NewCartLine, quantity: number) => void
  onOpen?: (product: ApiProduct) => void
  // NOUVEAU : masque la description (cartes bouquet de l'accueil).
  showDescription?: boolean
}) {
  const { data } = useShop()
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

  // MODIFIÉ : plus de sélecteur Variante — on prend la variante principale (panier/stock).
  const variant = primaryVariant(product)
  const [quantity, setQuantity] = useState(1)
  // NOUVEAU : choix Couleur / Forme préremplis avec la première option de chaque liste.
  const [color, setColor] = useState(colorOptions[0] ?? "")
  const [shape, setShape] = useState(shapeOptions[0] ?? "")
  const image = primaryImage(product)
  const maxQuantity = variant?.stockQuantity ?? undefined
  const title = productCardTitle(product, variant)

  const addToCart = () => {
    if (!variant) return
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
        name: product.nameFr,
        detail,
        priceAriary: variant.priceAriary,
        image,
        stockQuantity: variant.stockQuantity,
      },
      quantity,
    )
  }

  return (
    <div className={cardWrapperClasses} key={product.id}>
      <article className="productCard">
        <div
          className={onOpen ? "productImage clickableImage" : "productImage"}
          onClick={() => onOpen?.(product)}
        >
          {image ? (
            <img
              src={mediaUrl(image)}
              alt={index === 1 ? "" : product.nameFr}
              loading="lazy"
              decoding="async"
            />
          ) : (
            <div className="productImageFallback" aria-hidden="true" />
          )}
        </div>
        <div className="productInfo">
          <div>
            <h3>{title}</h3>
            <strong>{formatPrice(variant?.priceAriary ?? 0)}</strong>
          </div>
          {/* MODIFIÉ : description masquable (accueil) mais préservée sur la page Produits */}
          {showDescription !== false && product.descriptionFr && (
            <p>{product.descriptionFr}</p>
          )}
          {/* NOUVEAU : sélecteur Variété — masqué sur mobile via .choiceLabel */}
          {colorOptions.length > 0 && (
            <label className="choiceLabel">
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
          {/* NOUVEAU : sélecteur Forme — masqué sur mobile via .choiceLabel */}
          {shapeOptions.length > 0 && (
            <label className="choiceLabel">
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
          {/* MODIFIÉ : section Variante retirée — absente du design main */}
          <label>
            Quantité
            <input
              type="number"
              min={1}
              max={maxQuantity}
              value={quantity}
              onChange={(event) =>
                setQuantity(Math.max(1, Number(event.target.value) || 1))
              }
            />
          </label>
          <button
            className="addButton"
            onClick={addToCart}
            disabled={!variant}
          >
            Ajouter au panier <span>+</span>
          </button>
        </div>
      </article>
    </div>
  )
}
