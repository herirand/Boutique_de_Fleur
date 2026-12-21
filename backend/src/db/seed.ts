// seed idempotent depuis la config et les photos du storefront.
import { copyFile, mkdir, readFile, readdir } from 'node:fs/promises'
import { extname, join } from 'node:path'
import type { PoolClient } from 'pg'
import { env } from '../config/env.js'
import { FRONTEND_CONFIG_PATH, FRONTEND_IMPORTS_DIR, UPLOAD_DIR } from '../config/path.js'
import { hashPassword } from '../lib/auth.js'
import { queryOneWithClient, queryWithClient, withTransaction } from './query.js'
import { pool } from './pool.js'

interface Zone {
  name: string
  fee: number | null
  quartiers: string[]
}

interface Faq {
  q: string
  a: string
}

interface FrontendConfig {
  prices: Record<string, number>
  vasePrice: number
  surMesureMin: number
  whatsappNumber: string
  shop: {
    name: string
    address: string
    hours: string
    instagram: string
    facebook: string
    // NOUVEAU : coordonnées MVola optionnelles issues de la configuration.
    mvolaNumber?: string | null
    mvolaName?: string | null
  }
  delivery: {
    retraitGratuit: boolean
    zones: Zone[]
  }
  contact: {
    eventTypes: string[]
    services: { label: string; price: number }[]
  }
  faq: Faq[]
}

interface SeedProduct {
  frontendId: number
  category: 'bouquets' | 'tiges' | 'plantes'
  slug: string
  nameFr: string
  nameEn: string | null
  descriptionFr: string
  price: number
  variantCode: string
  image: string
}

const categories = [
  { slug: 'bouquets', labelFr: 'Bouquets', labelEn: 'Bouquets', sortOrder: 1 },
  { slug: 'tiges', labelFr: 'Tiges à l’unité', labelEn: 'Single stems', sortOrder: 2 },
  { slug: 'plantes', labelFr: 'Plantes', labelEn: 'Plants', sortOrder: 3 },
] as const

const imageExtensions = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif'])

function normalize(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
}

function withoutExtension(value: string) {
  return value.replace(/\.[^./]+$/, '')
}

function slugify(value: string) {
  return normalize(value)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100)
}

function splitBilingual(value: string | null | undefined) {
  if (!value) return { fr: null, en: null }
  const index = value.indexOf(' / ')
  if (index === -1) return { fr: value.trim(), en: null }
  return {
    fr: value.slice(0, index).trim(),
    en: value.slice(index + 3).trim() || null,
  }
}

function mimeType(filename: string) {
  switch (extname(filename).toLowerCase()) {
    case '.jpg':
    case '.jpeg':
      return 'image/jpeg'
    case '.png':
      return 'image/png'
    case '.webp':
      return 'image/webp'
    case '.avif':
      return 'image/avif'
    case '.gif':
      return 'image/gif'
    default:
      return 'application/octet-stream'
  }
}

async function upsertId(
  client: PoolClient,
  insertText: string,
  insertParams: unknown[],
  selectText: string,
  selectParams: unknown[],
): Promise<string> {
  const inserted = await queryOneWithClient<{ id: string }>(client, insertText, insertParams)
  if (inserted) return inserted.id
  const existing = await queryOneWithClient<{ id: string }>(client, selectText, selectParams)
  if (!existing) throw new Error(`Enregistrement introuvable après upsert : ${selectText}`)
  return existing.id
}

async function seedMedia(client: PoolClient): Promise<Map<string, string>> {
  const directory = join(UPLOAD_DIR, 'seed')
  await mkdir(directory, { recursive: true })

  const files = (await readdir(FRONTEND_IMPORTS_DIR))
    .filter((file) => imageExtensions.has(extname(file).toLowerCase()))
    .sort((a, b) => a.localeCompare(b))

  const byOriginalName = new Map<string, string>()
  for (const file of files) {
    const extension = extname(file).toLowerCase()
    const storageName = `${slugify(withoutExtension(file))}${extension}`
    const destination = join(directory, storageName)
    await copyFile(join(FRONTEND_IMPORTS_DIR, file), destination)

    const media = await queryOneWithClient<{ id: string }>(
      client,
      `INSERT INTO media (storage_path, original_filename, mime_type)
       VALUES ($1, $2, $3)
       ON CONFLICT (storage_path)
       DO UPDATE SET original_filename = EXCLUDED.original_filename
       RETURNING id`,
      [`/uploads/seed/${storageName}`, file, mimeType(file)],
    )
    if (!media) throw new Error(`Média non créé : ${file}`)
    byOriginalName.set(normalize(withoutExtension(file)), media.id)
  }

  return byOriginalName
}

function mediaId(media: Map<string, string>, filename: string): string {
  const id = media.get(normalize(withoutExtension(filename)))
  if (!id) throw new Error(`Photo seed introuvable : ${filename}`)
  return id
}

function productList(config: FrontendConfig): SeedProduct[] {
  return [
    {
      frontendId: 1,
      category: 'bouquets',
      slug: 'bouquet-s',
      nameFr: 'Bouquet S',
      nameEn: 'Bouquet S',
      descriptionFr: 'Fleurs de saison, composition libre',
      price: config.prices.mini,
      variantCode: 'S',
      image: 'bouquet S.JPG',
    },
    {
      frontendId: 2,
      category: 'bouquets',
      slug: 'bouquet-m',
      nameFr: 'Bouquet M',
      nameEn: 'Bouquet M',
      descriptionFr: 'Roses de jardin et feuillages délicats',
      price: config.prices.S,
      variantCode: 'M',
      image: 'bouquet M.JPG',
    },
    {
      frontendId: 3,
      category: 'bouquets',
      slug: 'bouquet-l',
      nameFr: 'Bouquet L',
      nameEn: 'Bouquet L',
      descriptionFr: 'Palette profonde, silhouette sculpturale',
      price: config.prices.M,
      variantCode: 'L',
      image: 'bouquet L.JPG',
    },
    {
      frontendId: 4,
      category: 'bouquets',
      slug: 'bouquet-xl',
      nameFr: 'Bouquet XL',
      nameEn: 'Bouquet XL',
      descriptionFr: 'Botte fraîche, origine selon saison',
      price: config.prices.L,
      variantCode: 'XL',
      image: 'bouquet XL.JPG',
    },
    {
      frontendId: 5,
      category: 'tiges',
      slug: 'cymbidium',
      nameFr: 'Cymbidium',
      nameEn: 'Cymbidium',
      descriptionFr: 'Tige graphique, tenue longue durée',
      price: config.prices.tige,
      variantCode: 'TIGE',
      image: 'boquet M.JPG',
    },
    {
      frontendId: 6,
      category: 'tiges',
      slug: 'rose-eternelle',
      nameFr: 'Rose éternelle',
      nameEn: 'Eternal rose',
      descriptionFr: 'Rose de jardin, pétales serrés',
      price: config.prices.tige,
      variantCode: 'TIGE',
      image: 'bouquet L option 2.JPG',
    },
    {
      frontendId: 7,
      category: 'tiges',
      slug: 'anthurium',
      nameFr: 'Anthurium',
      nameEn: 'Anthurium',
      descriptionFr: 'Corolle laquée, signature de l’atelier',
      price: config.prices.tige,
      variantCode: 'TIGE',
      image: 'produit ou accueil.JPG',
    },
    {
      frontendId: 8,
      category: 'tiges',
      slug: 'cattleya',
      nameFr: 'Cattleya',
      nameEn: 'Cattleya',
      descriptionFr: 'Orchidée corsage, parfum délicat',
      price: config.prices.tige,
      variantCode: 'TIGE',
      image: 'produit 1 ou accueil.JPG',
    },
    {
      frontendId: 9,
      category: 'plantes',
      slug: 'palmier-kentia',
      nameFr: 'Palmier kentia',
      nameEn: 'Kentia palm',
      descriptionFr: 'Élégant et facile à vivre',
      price: config.prices.plante,
      variantCode: 'STANDARD',
      image: 'produit 2 ou accueil.JPG',
    },
    {
      frontendId: 10,
      category: 'plantes',
      slug: 'fougere-de-boston',
      nameFr: 'Fougère de Boston',
      nameEn: 'Boston fern',
      descriptionFr: 'Frondaison aérée, aime la fraîcheur',
      price: config.prices.plante,
      variantCode: 'STANDARD',
      image: 'produit 3 ou accueil.JPG',
    },
    {
      frontendId: 11,
      category: 'plantes',
      slug: 'pothos-dore',
      nameFr: 'Pothos doré',
      nameEn: 'Golden pothos',
      descriptionFr: 'Retombant, tolère tous les coins',
      price: config.prices.plante,
      variantCode: 'STANDARD',
      image: 'option pour accueil ou a propos.JPG',
    },
    {
      frontendId: 12,
      category: 'plantes',
      slug: 'orchidee-phalaenopsis',
      nameFr: 'Orchidée phalaenopsis',
      nameEn: 'Phalaenopsis orchid',
      descriptionFr: 'Floraison durable, arrosage léger',
      price: config.prices.plante,
      variantCode: 'STANDARD',
      image: 'Apropos.jpeg',
    },
  ]
}

const seasonalIds: Record<string, number[]> = {
  printemps: [1, 2, 8, 9],
  ete: [2, 4, 7, 10],
  automne: [1, 3, 6, 11],
  hiver: [3, 4, 5, 12],
}

const galleryPhotos = [
  ["bouquet orchidée ou page d'accueil.JPG", 'Orchidées'],
  ['bouquet S.JPG', 'Bouquet S — fleurs de saison'],
  ['bouquet M.JPG', 'Bouquet M — roses de jardin'],
  ['bouquet L.JPG', 'Bouquet L — palette profonde'],
  ['bouquet XL.JPG', 'Bouquet XL — composition généreuse'],
  ['bouquet mini.JPG', 'Bouquet mini'],
  ['boquet M.JPG', 'Variation M'],
  ['bouquet L option 2.JPG', 'Variation L'],
  ['produit ou accueil.JPG', 'Composition signature'],
  ['produit 1 ou accueil.JPG', 'Composition I'],
  ['produit 2 ou accueil.JPG', 'Composition II'],
  ['produit 3 ou accueil.JPG', 'Composition III'],
  ['option pour accueil ou a propos.JPG', 'Étude florale I'],
  ['option 2 pour accueil ou à propos.JPG', 'Étude florale II'],
  ['Apropos.jpeg', 'L’atelier'],
] as const

const homePreview = [
  'produit ou accueil.JPG',
  'produit 1 ou accueil.JPG',
  'produit 2 ou accueil.JPG',
  'produit 3 ou accueil.JPG',
] as const

async function main() {
  const config = JSON.parse(await readFile(FRONTEND_CONFIG_PATH, 'utf8')) as FrontendConfig

  await withTransaction(async (client) => {
    const media = await seedMedia(client)
    const categoryIds = new Map<string, string>()
    for (const category of categories) {
      const id = await upsertId(
        client,
        `INSERT INTO categories (slug, label_fr, label_en, sort_order)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (slug) DO NOTHING
         RETURNING id`,
        [category.slug, category.labelFr, category.labelEn, category.sortOrder],
        `SELECT id FROM categories WHERE slug = $1`,
        [category.slug],
      )
      categoryIds.set(category.slug, id)
    }

    const products = productList(config)
    const productIds = new Map<number, string>()
    for (const product of products) {
      const categoryId = categoryIds.get(product.category)
      if (!categoryId) throw new Error(`Catégorie absente : ${product.category}`)
      const id = await upsertId(
        client,
        `INSERT INTO products (
          category_id, slug, name_fr, name_en, description_fr, is_featured, sort_order
        ) VALUES ($1, $2, $3, $4, $5, $6, $7)
        ON CONFLICT (slug) DO NOTHING
        RETURNING id`,
        [
          categoryId,
          product.slug,
          product.nameFr,
          product.nameEn,
          product.descriptionFr,
          product.category === 'bouquets',
          product.frontendId,
        ],
        `SELECT id FROM products WHERE slug = $1`,
        [product.slug],
      )
      productIds.set(product.frontendId, id)

      await queryWithClient(
        client,
        `INSERT INTO product_variants (
          product_id, code, label_fr, label_en, price_ariary, is_active, sort_order
        ) VALUES ($1, $2, $3, $4, $5, true, 0)
        ON CONFLICT (product_id, code) DO NOTHING`,
        [id, product.variantCode, product.variantCode, product.variantCode, product.price],
      )

      await queryWithClient(
        client,
        `INSERT INTO product_images (product_id, media_id, is_primary, sort_order)
         VALUES ($1, $2, true, 0)
         ON CONFLICT (product_id, media_id) DO NOTHING`,
        [id, mediaId(media, product.image)],
      )
    }

    for (const [season, ids] of Object.entries(seasonalIds)) {
      for (const [index, frontendId] of ids.entries()) {
        const productId = productIds.get(frontendId)
        if (!productId) continue
        await queryWithClient(
          client,
          `INSERT INTO seasonal_products (season, product_id, sort_order)
           VALUES ($1, $2, $3)
           ON CONFLICT (season, product_id) DO NOTHING`,
          [season, productId, index],
        )
      }
    }

    const galleryPlacements: Array<[string, string, number, string | null]> = []
    galleryPlacements.push(['hero', 'Apropos.jpeg', 0, null])
    homePreview.forEach((file, index) => galleryPlacements.push(['home_preview', file, index, null]))
    galleryPhotos.forEach(([file, caption], index) =>
      galleryPlacements.push(['gallery', file, index, caption]),
    )
    galleryPlacements.push(['about', 'option pour accueil ou a propos.JPG', 0, null])
    galleryPlacements.push(['about', 'option 2 pour accueil ou à propos.JPG', 1, null])

    const seen = new Set<string>()
    for (const [placement, file, sortOrder, caption] of galleryPlacements) {
      const id = mediaId(media, file)
      const key = `${id}:${placement}`
      if (seen.has(key)) continue
      seen.add(key)
      await queryWithClient(
        client,
        `INSERT INTO gallery_images (media_id, placement, sort_order, is_published)
         VALUES ($1, $2, $3, true)
         ON CONFLICT (media_id, placement) DO NOTHING`,
        [id, placement, sortOrder],
      )
      if (caption) {
        await queryWithClient(
          client,
          `UPDATE media SET caption_fr = COALESCE(caption_fr, $2) WHERE id = $1`,
          [id, caption],
        )
      }
    }

    const hours = splitBilingual(config.shop.hours)
    await queryWithClient(
      client,
      `INSERT INTO site_settings (
        id, shop_name, address, hours_fr, hours_en, instagram, facebook, whatsapp_number,
        mvola_number, mvola_name,
        currency, vase_price_ariary, sur_mesure_min_ariary, pickup_free, default_locale
      ) VALUES (1, $1, $2, $3, $4, $5, $6, $7, $8, $9, 'MGA', $10, $11, $12, 'fr')
      ON CONFLICT (id) DO UPDATE SET
        hours_fr = COALESCE(site_settings.hours_fr, EXCLUDED.hours_fr),
        hours_en = COALESCE(site_settings.hours_en, EXCLUDED.hours_en),
        instagram = COALESCE(site_settings.instagram, EXCLUDED.instagram),
        facebook = COALESCE(site_settings.facebook, EXCLUDED.facebook),
        whatsapp_number = COALESCE(site_settings.whatsapp_number, EXCLUDED.whatsapp_number),
        mvola_number = COALESCE(site_settings.mvola_number, EXCLUDED.mvola_number),
        mvola_name = COALESCE(site_settings.mvola_name, EXCLUDED.mvola_name),
        vase_price_ariary = CASE WHEN site_settings.vase_price_ariary = 0
          THEN EXCLUDED.vase_price_ariary ELSE site_settings.vase_price_ariary END,
        sur_mesure_min_ariary = CASE WHEN site_settings.sur_mesure_min_ariary = 0
          THEN EXCLUDED.sur_mesure_min_ariary ELSE site_settings.sur_mesure_min_ariary END`,
      [
        config.shop.name,
        config.shop.address,
        hours.fr,
        hours.en,
        config.shop.instagram,
        config.shop.facebook,
        config.whatsappNumber,
        config.shop.mvolaNumber ?? null,
        config.shop.mvolaName ?? null,
        config.vasePrice,
        config.surMesureMin,
        config.delivery.retraitGratuit,
      ],
    )

    for (const [index, faq] of config.faq.entries()) {
      const question = splitBilingual(faq.q)
      const answer = splitBilingual(faq.a)
      const existing = await queryOneWithClient<{ id: string }>(
        client,
        `SELECT id FROM faqs WHERE question_fr = $1`,
        [question.fr],
      )
      if (existing) continue
      await queryWithClient(
        client,
        `INSERT INTO faqs (question_fr, question_en, answer_fr, answer_en, sort_order, is_published)
         VALUES ($1, $2, $3, $4, $5, true)`,
        [question.fr, question.en, answer.fr, answer.en, index],
      )
    }

    for (const [table, values] of [
      ['contact_event_types', config.contact.eventTypes],
      ['contact_services', config.contact.services],
    ] as const) {
      if (table === 'contact_services') {
        for (const [index, service] of values.entries()) {
          await queryWithClient(
            client,
            `INSERT INTO ${table} (label_fr, sort_order, is_active, price_ariary)
             SELECT $1, $2, true, $3
             WHERE NOT EXISTS (SELECT 1 FROM ${table} WHERE label_fr = $1)`,
            [service.label, index, service.price],
          )
        }
        // NOUVEAU : crée un montant par défaut si la prestation n'en a aucun.
        for (const service of values) {
          if (service.price <= 0) continue
          const serviceRow = await queryOneWithClient<{ id: number }>(
            client,
            `SELECT id FROM contact_services WHERE label_fr = $1 ORDER BY id LIMIT 1`,
            [service.label],
          )
          if (!serviceRow) continue
          await queryWithClient(
            client,
            `INSERT INTO contact_service_price_options (service_id, price_ariary, sort_order, is_active)
             SELECT $1, $2, 0, true
             WHERE NOT EXISTS (
               SELECT 1 FROM contact_service_price_options WHERE service_id = $1
             )`,
            [serviceRow.id, service.price],
          )
        }
      } else {
        for (const [index, label] of values.entries()) {
          await queryWithClient(
            client,
            `INSERT INTO ${table} (label_fr, sort_order, is_active)
             SELECT $1, $2, true
             WHERE NOT EXISTS (SELECT 1 FROM ${table} WHERE label_fr = $1)`,
            [label, index],
          )
        }
      }
    }

    for (const [index, zone] of config.delivery.zones.entries()) {
      const slug = slugify(zone.name)
      const zoneId = await upsertId(
        client,
        `INSERT INTO delivery_zones (slug, name_fr, fee_ariary, sort_order, is_active)
         VALUES ($1, $2, $3, $4, true)
         ON CONFLICT (slug) DO NOTHING
         RETURNING id`,
        [slug, zone.name, zone.fee, index],
        `SELECT id FROM delivery_zones WHERE slug = $1`,
        [slug],
      )
      for (const [neighborhoodIndex, neighborhood] of zone.quartiers.entries()) {
        await queryWithClient(
          client,
          `INSERT INTO delivery_neighborhoods (zone_id, name, sort_order, is_active)
           VALUES ($1, $2, $3, true)
           ON CONFLICT (zone_id, name) DO NOTHING`,
          [zoneId, neighborhood, neighborhoodIndex],
        )
      }
    }

    const contentPages = [
      {
        slug: 'livraison',
        titleFr: 'Livraison & retrait',
        bodyFr: [
          'Retrouvez les zones desservies, les frais de livraison et les modalités de retrait.',
          ...config.delivery.zones.map(
            (zone) =>
              `${zone.name} : ${zone.quartiers.length > 0 ? `${zone.quartiers.join(', ')}. ` : ''
              }${zone.fee === null
                ? 'Frais à confirmer.'
                : zone.fee === 0
                  ? 'Livraison offerte.'
                  : `${zone.fee} Ar.`
              }`,
          ),
          config.delivery.retraitGratuit
            ? 'Retrait gratuit à l’atelier, créneaux et adresse à confirmer.'
            : 'Retrait à l’atelier, créneaux et adresse à confirmer.',
        ].join('\n\n'),
      },
      {
        slug: 'mentions-legales',
        titleFr: 'Mentions légales',
        bodyFr:
          'Cette page est une maquette. Les informations juridiques définitives restent à compléter.\n\nÉditeur du site : raison sociale, adresse, immatriculation et coordonnées à compléter.\n\nHébergement : prestataire, adresse et coordonnées à compléter.',
      },
      {
        slug: 'confidentialite',
        titleFr: 'Politique de confidentialité',
        bodyFr:
          'Cette politique provisoire sera validée avant la mise en ligne du site.\n\nDonnées collectées : les données utiles à la commande ou à une demande de devis sont limitées aux informations saisies dans les formulaires.\n\nVos droits : les coordonnées du responsable de traitement et la procédure d’exercice des droits restent à compléter.',
      },
    ]

    for (const page of contentPages) {
      await queryWithClient(
        client,
        `INSERT INTO content_pages (slug, title_fr, body_fr, is_published)
         VALUES ($1, $2, $3, true)
         ON CONFLICT (slug) DO NOTHING`,
        [page.slug, page.titleFr, page.bodyFr],
      )
    }

    // options "Couleur" / "Forme" des cartes produit (idempotent).
    const choiceOptions: Array<{ kind: 'color' | 'shape'; labelFr: string; sortOrder: number }> = [
      { kind: 'color', labelFr: 'Chaudes (ocre / jaune / orange)', sortOrder: 1 },
      { kind: 'color', labelFr: 'Froides (violet / bleu)', sortOrder: 2 },
      { kind: 'color', labelFr: 'Mélangées (chaud et froid)', sortOrder: 3 },
      { kind: 'color', labelFr: 'Neutres (rose / blanc)', sortOrder: 4 },
      { kind: 'shape', labelFr: 'Rond', sortOrder: 1 },
      { kind: 'shape', labelFr: 'Structuré', sortOrder: 2 },
      { kind: 'shape', labelFr: 'Piqué sur mousse', sortOrder: 3 },
    ]
    for (const option of choiceOptions) {
      await queryWithClient(
        client,
        `INSERT INTO product_choice_options (kind, label_fr, sort_order, is_active)
         VALUES ($1, $2, $3, true)
         ON CONFLICT (kind, label_fr) DO NOTHING`,
        [option.kind, option.labelFr, option.sortOrder],
      )
    }

    if (env.ADMIN_EMAIL && env.ADMIN_PASSWORD) {
      console.log('********************************************************************************')
      console.log(env.ADMIN_PASSWORD)
      console.log('********************************************************************************')
      const passwordHash = await hashPassword(env.ADMIN_PASSWORD)
      await queryWithClient(
        client,
        `INSERT INTO admin_users (email, password_hash, display_name)
         VALUES ($1, $2, $3)
         ON CONFLICT (email) DO UPDATE SET
           password_hash = EXCLUDED.password_hash,
           display_name = EXCLUDED.display_name,
           is_active = true`,
        [env.ADMIN_EMAIL, passwordHash, env.ADMIN_NAME],
      )
    }
  })
}

main()
  .then(async () => {
    await pool.end()
    console.log('Seed terminé.')
  })
  .catch(async (error) => {
    console.error('Échec du seed :', error)
    await pool.end().catch(() => undefined)
    process.exit(1)
  })
