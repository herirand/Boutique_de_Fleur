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
  showDescription?: boolean
}) {
  const { data } = useShop()
  const showChoices = product.category.slug !== "plantes"
  const showShape = showChoices && product.category.slug !== "tiges"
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

  const variant = primaryVariant(product)
  const [quantity, setQuantity] = useState(1)
  const [color, setColor] = useState(colorOptions[0] ?? "")
  const [shape, setShape] = useState(shapeOptions[0] ?? "")
  const image = primaryImage(product)
  const maxQuantity = variant?.stockQuantity ?? undefined
  const title = productCardTitle(product, variant)

  const addToCart = () => {
    if (!variant) return
    const detail = [productDetailLabel(product, variant), color, shape]
      .filter(Boolean)
      .join(" · ")
    add(
      {
        productId: product.id,
        variantId: variant.id,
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
          {showDescription !== false && product.descriptionFr && (
            <p>{product.descriptionFr}</p>
          )}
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
