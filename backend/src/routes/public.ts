// NOUVEAU : API publique en lecture seule pour le storefront.
import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { NotFoundError } from '../lib/app.error.js'
import { slugParamSchema } from '../schemas/catalog.js'
import {
  currentSeason,
  getContentPage,
  getProductBySlug,
  getSettings,
  listCategories,
  listChoiceOptions,
  listContactOptions,
  listDeliveryZones,
  listFaqs,
  listGallery,
  listProducts,
  listSeasonalProducts,
} from '../services/catalog.js'
import type { Season } from '../types/domain.js'

const productQuerySchema = z.object({
  category: z.string().trim().max(120).optional(),
  season: z.enum(['printemps', 'ete', 'automne', 'hiver']).optional(),
  featured: z.enum(['true', 'false']).optional(),
  search: z.string().trim().max(120).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(100),
  offset: z.coerce.number().int().min(0).default(0),
})

const seasonSchema = z.enum(['printemps', 'ete', 'automne', 'hiver'])

export const publicRoutes: FastifyPluginAsync = async (app) => {
  app.get('/health', { schema: { tags: ['public'] } }, async () => {
    return { status: 'ok', service: 'ifleur-api' }
  })

  app.get('/settings', { schema: { tags: ['public'] } }, async () => {
    const settings = await getSettings()
    if (!settings) throw new NotFoundError('Réglages')
    return settings
  })

  app.get('/categories', { schema: { tags: ['public'] } }, async () => {
    return listCategories(true)
  })

  app.get('/products', { schema: { tags: ['public'] } }, async (request) => {
    const query = productQuerySchema.parse(request.query)
    return listProducts({
      activeOnly: true,
      categorySlug: query.category,
      season: query.season,
      featured: query.featured === undefined ? undefined : query.featured === 'true',
      search: query.search,
      limit: query.limit,
      offset: query.offset,
    })
  })

  app.get('/products/:slug', { schema: { tags: ['public'] } }, async (request) => {
    const { slug } = slugParamSchema.parse(request.params)
    const product = await getProductBySlug(slug, true)
    if (!product) throw new NotFoundError('Produit')
    return product
  })

  app.get('/gallery', { schema: { tags: ['public'] } }, async () => {
    return listGallery(true)
  })

  app.get('/faqs', { schema: { tags: ['public'] } }, async () => {
    return listFaqs(true)
  })

  app.get('/contact-options', { schema: { tags: ['public'] } }, async () => {
    return listContactOptions(true)
  })

  app.get('/delivery-zones', { schema: { tags: ['public'] } }, async () => {
    return listDeliveryZones(true)
  })

  app.get('/content-pages/:slug', { schema: { tags: ['public'] } }, async (request) => {
    const { slug } = slugParamSchema.parse(request.params)
    const page = await getContentPage(slug, true)
    if (!page) throw new NotFoundError('Page')
    return page
  })

  app.get('/seasons/current', { schema: { tags: ['public'] } }, async () => {
    const season = currentSeason()
    return {
      season,
      products: await listSeasonalProducts(season),
    }
  })

  app.get('/seasons/:season/products', { schema: { tags: ['public'] } }, async (request) => {
    const { season } = z.object({ season: seasonSchema }).parse(request.params)
    return {
      season,
      products: await listSeasonalProducts(season as Season),
    }
  })

  app.get('/bootstrap', { schema: { tags: ['public'] } }, async () => {
    const season = currentSeason()
    const [
      settings,
      categories,
      products,
      gallery,
      faqs,
      contact,
      delivery,
      seasonal,
      // NOUVEAU : options "Couleur" / "Forme" exposées au storefront.
      choiceOptions,
    ] = await Promise.all([
      getSettings(),
      listCategories(true),
      listProducts({ activeOnly: true, limit: 200 }),
      listGallery(true),
      listFaqs(true),
      listContactOptions(true),
      listDeliveryZones(true),
      listSeasonalProducts(season),
      listChoiceOptions(true),
    ])

    if (!settings) throw new NotFoundError('Réglages')
    return {
      settings,
      categories,
      products,
      gallery,
      faqs,
      contact,
      delivery,
      season,
      seasonal,
      productChoices: {
        colors: choiceOptions.filter((option) => option.kind === 'color'),
        shapes: choiceOptions.filter((option) => option.kind === 'shape'),
      },
    }
  })
}
