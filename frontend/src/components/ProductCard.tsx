// MODIFIÉ : carte produit branchée sur l'API, variante et quantité réelles.
import { useMemo, useState } from "react"
import type { ApiProduct } from "@/api/types"
import type { NewCartLine } from "@/context/CartContext"
import { formatPrice } from "@/data/format"
import {
  activeVariants,
  primaryImage,
  primaryVariant,
  productCardTitle,
  productDetailLabel,
} from "@/lib/catalog"
import { mediaUrl } from "@/lib/media"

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
}: {
  product: ApiProduct
  index: number
  add: (item: NewCartLine, quantity: number) => void
  onOpen?: (product: ApiProduct) => void
}) {
  const variants = useMemo(() => activeVariants(product), [product])
  const fallbackVariant = primaryVariant(product)
  const [variantId, setVariantId] = useState(fallbackVariant?.id ?? 0)
  const [quantity, setQuantity] = useState(1)
  const variant = variants.find((entry) => entry.id === variantId) ?? fallbackVariant
  const image = primaryImage(product)
  const maxQuantity = variant?.stockQuantity ?? undefined
  const title = productCardTitle(product, variant)

  const addToCart = () => {
    if (!variant) return
    add(
      {
        productId: product.id,
        variantId: variant.id,
        name: product.nameFr,
        detail: productDetailLabel(product, variant),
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
          <p>{product.descriptionFr}</p>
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
