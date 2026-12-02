// MODIFIÉ : fiche produit API avec variantes, quantité et galerie réelle.
import { useMemo, useState } from "react"
import type { ApiProduct } from "@/api/types"
import type { Page } from "@/types"
import type { NewCartLine } from "@/context/CartContext"
import { formatPrice } from "@/data/format"
import {
  activeVariants,
  primaryVariant,
  productDetailLabel,
  productImages,
} from "@/lib/catalog"
import { mediaUrl } from "@/lib/media"

export default function ProductDetail({
  product,
  add,
  go,
}: {
  product: ApiProduct
  add: (item: NewCartLine, quantity: number) => void
  go: (p: Page) => void
}) {
  const photos = useMemo(() => productImages(product), [product])
  const [main, setMain] = useState(photos[0] ?? "")
  const [variantId, setVariantId] = useState(
    primaryVariant(product)?.id ?? product.variants[0]?.id ?? 0,
  )
  const [quantity, setQuantity] = useState(1)
  const variants = activeVariants(product)
  const variant =
    variants.find((entry) => entry.id === variantId) ??
    primaryVariant(product) ??
    product.variants[0]

  const addToCart = () => {
    if (!variant) return
    add(
      {
        productId: product.id,
        variantId: variant.id,
        name: product.nameFr,
        detail: productDetailLabel(product, variant),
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

          <label>
            Variante
            <select
              value={variant?.id ?? ""}
              onChange={(event) => setVariantId(Number(event.target.value))}
              disabled={variants.length === 0}
            >
              {variants.length === 0 && <option value="">Indisponible</option>}
              {variants.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.labelFr}
                </option>
              ))}
            </select>
          </label>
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
