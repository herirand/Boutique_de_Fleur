// NOUVEAU : adaptateurs d'affichage entre les produits API et le storefront.
import type { ApiProduct, ApiVariant } from '@/api/types'
import { mediaUrl } from '@/lib/media'

export function activeVariants(product: ApiProduct): ApiVariant[] {
  return product.variants.filter((variant) => variant.isActive)
}

export function primaryVariant(product: ApiProduct): ApiVariant | undefined {
  return activeVariants(product)[0] ?? product.variants[0]
}

export function primaryImage(product: ApiProduct): string {
  const image = product.images.find((entry) => entry.isPrimary) ?? product.images[0]
  return mediaUrl(image?.url)
}

export function productImages(product: ApiProduct): string[] {
  return product.images
    .slice()
    .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary) || a.sortOrder - b.sortOrder)
    .map((image) => mediaUrl(image.url))
    .filter(Boolean)
}

export function productCardTitle(product: ApiProduct, variant?: ApiVariant): string {
  if (product.category.slug === 'bouquets' && variant?.labelFr) return variant.labelFr
  return product.nameFr
}

export function productDetailLabel(product: ApiProduct, variant?: ApiVariant): string {
  if (product.category.slug === 'bouquets' && variant?.labelFr) {
    return `Taille ${variant.labelFr}`
  }
  if (variant?.labelFr === 'TIGE') return 'Tige'
  if (variant?.labelFr === 'STANDARD') {
    return product.category.slug === 'plantes' ? 'Plante' : variant.labelFr
  }
  return variant?.labelFr || product.category.labelFr
}

export function productCategoryLabel(product: ApiProduct): string {
  return product.category.labelFr
}
