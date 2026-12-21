// lectures publiques et admin du catalogue, du contenu et de la livraison.
import {
  query,
  queryOne,
  queryWithClient,
  withTransaction,
  type Queryable,
} from '../db/query.js'
import type {
  Category,
  ContactOption,
  ContactPriceOption,
  ContactService,
  ContentPage,
  DeliveryNeighborhood,
  DeliveryZone,
  Faq,
  GalleryImage,
  GalleryPlacement,
  Product,
  ProductChoiceConfig,
  ProductChoiceEntry,
  ProductChoiceKind,
  ProductChoiceOption,
  ProductChoiceValue,
  ProductChoiceValues,
  ProductChoiceWriteInput,
  ProductImage,
  ProductVariant,
  Season,
  SiteSettings,
} from '../types/domain.js'

interface ProductRow {
  id: number
  slug: string
  nameFr: string
  nameEn: string | null
  descriptionFr: string | null
  descriptionEn: string | null
  isActive: boolean
  isFeatured: boolean
  sortOrder: number
  createdAt: string
  updatedAt: string
  categoryId: number
  categorySlug: string
  categoryLabelFr: string
  categoryLabelEn: string | null
  categoryDescriptionFr: string | null
  categoryDescriptionEn: string | null
  categorySortOrder: number
  categoryIsActive: boolean
  categoryCreatedAt: string
  categoryUpdatedAt: string
}

interface ProductListOptions {
  activeOnly?: boolean
  categorySlug?: string
  featured?: boolean
  season?: Season
  search?: string
  limit?: number
  offset?: number
  slug?: string
}

const categorySelect = `
  id, slug, label_fr, label_en, description_fr, description_en,
  sort_order, is_active, created_at, updated_at
`

export async function getSettings(): Promise<SiteSettings | null> {
  return queryOne<SiteSettings>(
    `SELECT id, shop_name, address, hours_fr, hours_en, instagram, facebook,
            whatsapp_number, email, mvola_number, mvola_name, currency,
            vase_price_ariary, sur_mesure_min_ariary,
            pickup_free, default_locale, created_at, updated_at
     FROM site_settings
     WHERE id = 1`,
  )
}

// options actives "Couleur" / "Forme" des cartes produit.
export async function listChoiceOptions(activeOnly = true): Promise<ProductChoiceOption[]> {
  return query<ProductChoiceOption>(
    `SELECT id, kind, label_fr, label_en, sort_order, is_active, created_at, updated_at
     FROM product_choice_options
     ${activeOnly ? 'WHERE is_active = true' : ''}
     ORDER BY kind, sort_order, label_fr`,
  )
}

const productChoiceSelect = `
  id, product_id, kind, label_fr, label_en, sort_order, is_active, created_at, updated_at
`

async function loadGlobalChoiceOptions(db?: Queryable): Promise<ProductChoiceOption[]> {
  const text = `SELECT id, kind, label_fr, label_en, sort_order, is_active, created_at, updated_at
                FROM product_choice_options
                WHERE is_active = true
                ORDER BY kind, sort_order, label_fr`
  return db
    ? queryWithClient<ProductChoiceOption>(db, text)
    : query<ProductChoiceOption>(text)
}

function toChoiceValue(option: ProductChoiceOption | ProductChoiceEntry): ProductChoiceValue {
  return {
    id: option.id,
    labelFr: option.labelFr,
    labelEn: option.labelEn,
    sortOrder: option.sortOrder,
    isActive: option.isActive,
  }
}

// options effectives de plusieurs produits en une requête (batch).
// Un type sans surcharge hérite des globales ; un type surchargé utilise ses lignes actives.
export async function loadProductChoices(
  productIds: number[],
  db?: Queryable,
): Promise<Map<number, ProductChoiceValues>> {
  const map = new Map<number, ProductChoiceValues>()
  const uniqueIds = [...new Set(productIds)]
  if (uniqueIds.length === 0) return map

  const overridesText = `SELECT ${productChoiceSelect}
                         FROM product_choices
                         WHERE product_id = ANY($1::bigint[])
                         ORDER BY product_id, kind, sort_order, label_fr`
  const [overrideRows, globalOptions] = await Promise.all([
    db
      ? queryWithClient<ProductChoiceEntry>(db, overridesText, [uniqueIds])
      : query<ProductChoiceEntry>(overridesText, [uniqueIds]),
    loadGlobalChoiceOptions(db),
  ])

  const globalColors = globalOptions
    .filter((option) => option.kind === 'color')
    .map((option) => option.labelFr)
  const globalShapes = globalOptions
    .filter((option) => option.kind === 'shape')
    .map((option) => option.labelFr)

  const overridesByProduct = new Map<number, ProductChoiceEntry[]>()
  for (const row of overrideRows) {
    const list = overridesByProduct.get(row.productId) ?? []
    list.push(row)
    overridesByProduct.set(row.productId, list)
  }

  for (const productId of uniqueIds) {
    const rows = overridesByProduct.get(productId) ?? []
    const hasColor = rows.some((row) => row.kind === 'color')
    const hasShape = rows.some((row) => row.kind === 'shape')
    map.set(productId, {
      colors: hasColor
        ? rows
          .filter((row) => row.kind === 'color' && row.isActive)
          .map((row) => row.labelFr)
        : globalColors,
      shapes: hasShape
        ? rows
          .filter((row) => row.kind === 'shape' && row.isActive)
          .map((row) => row.labelFr)
        : globalShapes,
    })
  }

  return map
}

// état complet des options d'un produit pour l'écran d'administration.
export async function getProductChoiceConfig(productId: number): Promise<ProductChoiceConfig> {
  const [overrideRows, globalOptions] = await Promise.all([
    query<ProductChoiceEntry>(
      `SELECT ${productChoiceSelect}
       FROM product_choices
       WHERE product_id = $1
       ORDER BY kind, sort_order, label_fr`,
      [productId],
    ),
    loadGlobalChoiceOptions(),
  ])

  const build = (kind: ProductChoiceKind) => {
    const rows = overrideRows.filter((row) => row.kind === kind)
    if (rows.length > 0) {
      return {
        inherited: false,
        values: rows.filter((row) => row.isActive).map(toChoiceValue),
      }
    }
    return {
      inherited: true,
      values: globalOptions.filter((option) => option.kind === kind).map(toChoiceValue),
    }
  }

  const colors = build('color')
  const shapes = build('shape')

  return {
    colors: colors.values,
    shapes: shapes.values,
    inherited: { colors: colors.inherited, shapes: shapes.inherited },
  }
}

// remplace en une transaction les options d'un produit pour un type.
// Les libellés absents sont désactivés (jamais supprimés) pour conserver l'historique.
export async function replaceProductChoices(
  productId: number,
  kind: ProductChoiceKind,
  options: ProductChoiceWriteInput[],
): Promise<void> {
  await withTransaction(async (client) => {
    for (const [index, option] of options.entries()) {
      await queryWithClient(
        client,
        `INSERT INTO product_choices (
          product_id, kind, label_fr, label_en, sort_order, is_active
        ) VALUES ($1, $2, $3, $4, $5, $6)
        ON CONFLICT (product_id, kind, label_fr)
        DO UPDATE SET
          label_en = EXCLUDED.label_en,
          sort_order = EXCLUDED.sort_order,
          is_active = EXCLUDED.is_active`,
        [
          productId,
          kind,
          option.labelFr,
          option.labelEn,
          option.sortOrder ?? index,
          option.isActive,
        ],
      )
    }

    const activeLabels = options
      .filter((option) => option.isActive)
      .map((option) => option.labelFr)
    await queryWithClient(
      client,
      `UPDATE product_choices SET is_active = false
       WHERE product_id = $1 AND kind = $2 AND label_fr <> ALL($3::text[])`,
      [productId, kind, activeLabels],
    )
  })
}

// supprime les surcharges d'un type → le produit ré-hérite des globales.
export async function resetProductChoices(
  productId: number,
  kind: ProductChoiceKind,
): Promise<void> {
  await query(`DELETE FROM product_choices WHERE product_id = $1 AND kind = $2`, [
    productId,
    kind,
  ])
}

export async function listCategories(activeOnly = true): Promise<Category[]> {
  return query<Category>(
    `SELECT ${categorySelect}
     FROM categories
     ${activeOnly ? 'WHERE is_active = true' : ''}
     ORDER BY sort_order, label_fr`,
  )
}

async function loadVariants(productIds: number[]): Promise<Map<number, ProductVariant[]>> {
  const map = new Map<number, ProductVariant[]>()
  if (productIds.length === 0) return map

  const rows = await query<ProductVariant>(
    `SELECT id, product_id, code, label_fr, label_en, price_ariary, stock_quantity,
            is_active, sort_order, created_at, updated_at
     FROM product_variants
     WHERE product_id = ANY($1::bigint[])
     ORDER BY product_id, sort_order, code`,
    [productIds],
  )

  for (const variant of rows) {
    const list = map.get(variant.productId) ?? []
    list.push(variant)
    map.set(variant.productId, list)
  }

  return map
}

async function loadImages(productIds: number[]): Promise<Map<number, ProductImage[]>> {
  const map = new Map<number, ProductImage[]>()
  if (productIds.length === 0) return map

  const rows = await query<{
    productId: number
    mediaId: number
    storagePath: string
    altFr: string | null
    altEn: string | null
    captionFr: string | null
    captionEn: string | null
    isPrimary: boolean
    sortOrder: number
  }>(
    `SELECT pi.product_id, pi.media_id, pi.is_primary, pi.sort_order,
            m.storage_path, m.alt_fr, m.alt_en, m.caption_fr, m.caption_en
     FROM product_images pi
     JOIN media m ON m.id = pi.media_id
     WHERE pi.product_id = ANY($1::bigint[])
     ORDER BY pi.product_id, pi.is_primary DESC, pi.sort_order`,
    [productIds],
  )

  for (const row of rows) {
    const list = map.get(row.productId) ?? []
    list.push({
      mediaId: row.mediaId,
      url: row.storagePath,
      altFr: row.altFr,
      altEn: row.altEn,
      captionFr: row.captionFr,
      captionEn: row.captionEn,
      isPrimary: row.isPrimary,
      sortOrder: row.sortOrder,
    })
    map.set(row.productId, list)
  }

  return map
}

export async function listProducts(options: ProductListOptions = {}): Promise<Product[]> {
  const activeOnly = options.activeOnly ?? true
  const limit = Math.min(Math.max(options.limit ?? 100, 1), 200)
  const offset = Math.max(options.offset ?? 0, 0)
  const conditions: string[] = []
  const params: unknown[] = []

  if (activeOnly) conditions.push('p.is_active = true')
  if (options.slug) {
    params.push(options.slug)
    conditions.push(`p.slug = $${params.length}`)
  }
  if (options.categorySlug) {
    params.push(options.categorySlug)
    conditions.push(`c.slug = $${params.length}`)
  }
  if (options.featured !== undefined) {
    params.push(options.featured)
    conditions.push(`p.is_featured = $${params.length}`)
  }
  if (options.search) {
    params.push(`%${options.search}%`)
    conditions.push(`(p.name_fr ILIKE $${params.length} OR COALESCE(p.name_en, '') ILIKE $${params.length})`)
  }
  if (options.season) {
    params.push(options.season)
    conditions.push(`EXISTS (
      SELECT 1 FROM seasonal_products sp
      WHERE sp.product_id = p.id AND sp.season = $${params.length}
    )`)
  }

  params.push(limit, offset)
  const limitParam = params.length - 1
  const offsetParam = params.length

  const rows = await query<ProductRow>(
    `SELECT p.*, c.slug AS category_slug, c.label_fr AS category_label_fr,
            c.label_en AS category_label_en, c.description_fr AS category_description_fr,
            c.description_en AS category_description_en, c.sort_order AS category_sort_order,
            c.is_active AS category_is_active, c.created_at AS category_created_at,
            c.updated_at AS category_updated_at
     FROM products p
     JOIN categories c ON c.id = p.category_id
     ${conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''}
     ORDER BY p.sort_order, p.name_fr
     LIMIT $${limitParam} OFFSET $${offsetParam}`,
    params,
  )

  const ids = rows.map((row) => row.id)
  // chargement batch des options Couleur/Forme de chaque produit.
  const [variants, images, choices] = await Promise.all([
    loadVariants(ids),
    loadImages(ids),
    loadProductChoices(ids),
  ])

  return rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    nameFr: row.nameFr,
    nameEn: row.nameEn ?? null,
    descriptionFr: row.descriptionFr ?? null,
    descriptionEn: row.descriptionEn ?? null,
    isActive: row.isActive,
    isFeatured: row.isFeatured,
    sortOrder: row.sortOrder,
    category: {
      id: row.categoryId,
      slug: row.categorySlug,
      labelFr: row.categoryLabelFr,
      labelEn: row.categoryLabelEn ?? null,
      descriptionFr: row.categoryDescriptionFr ?? null,
      descriptionEn: row.categoryDescriptionEn ?? null,
      sortOrder: row.categorySortOrder,
      isActive: row.categoryIsActive,
      createdAt: row.categoryCreatedAt,
      updatedAt: row.categoryUpdatedAt,
    },
    variants: (variants.get(row.id) ?? []).filter((variant) => !activeOnly || variant.isActive),
    images: images.get(row.id) ?? [],
    choices: choices.get(row.id) ?? { colors: [], shapes: [] },
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }))
}

export async function getProductBySlug(slug: string, activeOnly = true): Promise<Product | null> {
  const products = await listProducts({ slug, activeOnly, limit: 1 })
  return products[0] ?? null
}

export async function listGallery(activeOnly = true): Promise<Record<GalleryPlacement, GalleryImage[]>> {
  const rows = await query<{
    id: number
    placement: GalleryPlacement
    sortOrder: number
    isPublished: boolean
    createdAt: string
    updatedAt: string
    mediaId: number
    storagePath: string
    originalFilename: string | null
    mimeType: string
    width: number | null
    height: number | null
    byteSize: number | null
    altFr: string | null
    altEn: string | null
    captionFr: string | null
    captionEn: string | null
    mediaCreatedAt: string
    mediaUpdatedAt: string
  }>(
    `SELECT gi.id, gi.placement, gi.sort_order, gi.is_published, gi.created_at, gi.updated_at,
            m.id AS media_id, m.storage_path, m.original_filename, m.mime_type,
            m.width, m.height, m.byte_size, m.alt_fr, m.alt_en, m.caption_fr, m.caption_en,
            m.created_at AS media_created_at, m.updated_at AS media_updated_at
     FROM gallery_images gi
     JOIN media m ON m.id = gi.media_id
     ${activeOnly ? 'WHERE gi.is_published = true' : ''}
     ORDER BY gi.placement, gi.sort_order`,
  )

  const result: Record<GalleryPlacement, GalleryImage[]> = {
    hero: [],
    home_preview: [],
    gallery: [],
    about: [],
  }

  for (const row of rows) {
    result[row.placement].push({
      id: row.id,
      placement: row.placement,
      sortOrder: row.sortOrder,
      isPublished: row.isPublished,
      media: {
        id: row.mediaId,
        storagePath: row.storagePath,
        originalFilename: row.originalFilename,
        mimeType: row.mimeType,
        width: row.width,
        height: row.height,
        byteSize: row.byteSize,
        altFr: row.altFr,
        altEn: row.altEn,
        captionFr: row.captionFr,
        captionEn: row.captionEn,
        createdBy: null,
        createdAt: row.mediaCreatedAt,
        updatedAt: row.mediaUpdatedAt,
      },
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    })
  }

  return result
}

export async function listFaqs(activeOnly = true): Promise<Faq[]> {
  return query<Faq>(
    `SELECT id, question_fr, question_en, answer_fr, answer_en, sort_order,
            is_published, created_at, updated_at
     FROM faqs
     ${activeOnly ? 'WHERE is_published = true' : ''}
     ORDER BY sort_order, id`,
  )
}

export async function listContactOptions(
  activeOnly = true,
): Promise<{ eventTypes: ContactOption[]; services: ContactService[] }> {
  const filter = activeOnly ? 'WHERE is_active = true' : ''
  const [eventTypes, services] = await Promise.all([
    query<ContactOption>(
      `SELECT id, label_fr, label_en, sort_order, is_active, created_at, updated_at
       FROM contact_event_types ${filter} ORDER BY sort_order, label_fr`,
    ),
    query<ContactOption & { priceAriary: number }>(
      `SELECT id, label_fr, label_en, sort_order, is_active, price_ariary, created_at, updated_at
       FROM contact_services ${filter} ORDER BY sort_order, label_fr`,
    ),
  ])

  // NOUVEAU : charge les montants multiples par prestation puis les regroupe.
  const serviceIds = services.map((service) => service.id)
  const priceOptions =
    serviceIds.length > 0
      ? await query<ContactPriceOption>(
          `SELECT id, service_id, price_ariary, sort_order, is_active, created_at, updated_at
           FROM contact_service_price_options
           WHERE service_id = ANY($1::bigint[]) ${activeOnly ? 'AND is_active = true' : ''}
           ORDER BY service_id, sort_order, price_ariary`,
          [serviceIds],
        )
      : []

  const byService = new Map<number, ContactPriceOption[]>()
  for (const option of priceOptions) {
    const list = byService.get(option.serviceId) ?? []
    list.push(option)
    byService.set(option.serviceId, list)
  }

  return {
    eventTypes,
    services: services.map((service) => ({
      ...service,
      priceOptions: byService.get(service.id) ?? [],
    })),
  }
}

export async function listDeliveryZones(activeOnly = true): Promise<DeliveryZone[]> {
  const zoneRows = await query<DeliveryZone>(
    `SELECT id, slug, name_fr, name_en, fee_ariary, is_active, sort_order, created_at, updated_at
     FROM delivery_zones
     ${activeOnly ? 'WHERE is_active = true' : ''}
     ORDER BY sort_order, name_fr`,
  )

  if (zoneRows.length === 0) return []

  const neighborhoodRows = await query<DeliveryNeighborhood>(
    `SELECT id, zone_id, name, is_active, sort_order, created_at, updated_at
     FROM delivery_neighborhoods
     ${activeOnly ? 'WHERE is_active = true' : ''}
     ORDER BY zone_id, sort_order, name`,
  )

  const byZone = new Map<number, DeliveryNeighborhood[]>()
  for (const neighborhood of neighborhoodRows) {
    const list = byZone.get(neighborhood.zoneId) ?? []
    list.push(neighborhood)
    byZone.set(neighborhood.zoneId, list)
  }

  return zoneRows.map((zone) => ({
    ...zone,
    neighborhoods: byZone.get(zone.id) ?? [],
  }))
}

export async function getContentPage(slug: string, activeOnly = true): Promise<ContentPage | null> {
  return queryOne<ContentPage>(
    `SELECT id, slug, title_fr, title_en, body_fr, body_en, is_published, created_at, updated_at
     FROM content_pages
     WHERE slug = $1 ${activeOnly ? 'AND is_published = true' : ''}`,
    [slug],
  )
}

export function currentSeason(date = new Date()): Season {
  const month = date.getMonth() + 1
  if (month >= 3 && month <= 5) return 'printemps'
  if (month >= 6 && month <= 8) return 'ete'
  if (month >= 9 && month <= 11) return 'automne'
  return 'hiver'
}

export async function listSeasonalProducts(season: Season): Promise<Product[]> {
  return listProducts({ season, activeOnly: true })
}
