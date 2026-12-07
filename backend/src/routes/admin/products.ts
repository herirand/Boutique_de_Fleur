// NOUVEAU : CRUD admin des produits, variantes et associations d'images.
import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { queryOne, queryOneWithClient, queryWithClient, withTransaction } from '../../db/query.js'
import { authenticate } from '../../lib/auth.js'
import { BadRequestError, NotFoundError } from '../../lib/app.error.js'
import {
  idParamSchema,
  productChoiceKindParamSchema,
  productChoiceReplaceSchema,
  productCreateSchema,
  productImageInputSchema,
  productImageUpdateSchema,
  productUpdateSchema,
  variantInputSchema,
  variantUpdateSchema,
} from '../../schemas/catalog.js'
import {
  getProductBySlug,
  getProductChoiceConfig,
  listProducts,
  replaceProductChoices,
  resetProductChoices,
} from '../../services/catalog.js'

const variantParamSchema = z.object({
  id: z.coerce.number().int().positive(),
  variantId: z.coerce.number().int().positive(),
})

const imageParamSchema = z.object({
  id: z.coerce.number().int().positive(),
  mediaId: z.coerce.number().int().positive(),
})

const productQuerySchema = z.object({
  category: z.string().trim().max(120).optional(),
  search: z.string().trim().max(120).optional(),
})

async function productSlugById(id: number): Promise<string> {
  const row = await queryOne<{ slug: string }>(`SELECT slug FROM products WHERE id = $1`, [id])
  if (!row) throw new NotFoundError('Produit')
  return row.slug
}

export const adminProductRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('preHandler', authenticate)

  app.get('/', async (request) => {
    const query = productQuerySchema.parse(request.query)
    return listProducts({
      activeOnly: false,
      categorySlug: query.category,
      search: query.search,
      limit: 200,
    })
  })

  app.get('/:id', async (request) => {
    const { id } = idParamSchema.parse(request.params)
    const slug = await productSlugById(id)
    const product = await getProductBySlug(slug, false)
    if (!product) throw new NotFoundError('Produit')
    return product
  })

  app.post('/', async (request, reply) => {
    const body = productCreateSchema.parse(request.body)
    const primaryImages = body.images?.filter((image) => image.isPrimary).length ?? 0
    if (primaryImages > 1) {
      throw new BadRequestError('Une seule image principale est autorisée', 'MULTIPLE_PRIMARY_IMAGES')
    }

    await withTransaction(async (client) => {
      const created = await queryOneWithClient<{ id: number }>(
        client,
        `INSERT INTO products (
          category_id, slug, name_fr, name_en, description_fr, description_en,
          is_active, is_featured, sort_order
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        RETURNING id`,
        [
          body.categoryId,
          body.slug,
          body.nameFr,
          body.nameEn ?? null,
          body.descriptionFr ?? null,
          body.descriptionEn ?? null,
          body.isActive ?? true,
          body.isFeatured ?? false,
          body.sortOrder ?? 0,
        ],
      )
      if (!created) throw new Error('Création du produit impossible')

      for (const [index, variant] of body.variants.entries()) {
        await queryWithClient(
          client,
          `INSERT INTO product_variants (
            product_id, code, label_fr, label_en, price_ariary, stock_quantity, is_active, sort_order
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [
            created.id,
            variant.code,
            variant.labelFr,
            variant.labelEn ?? null,
            variant.priceAriary,
            variant.stockQuantity ?? null,
            variant.isActive ?? true,
            variant.sortOrder ?? index,
          ],
        )
      }

      const explicitPrimary = (body.images ?? []).findIndex((image) => image.isPrimary === true)
      for (const [index, image] of (body.images ?? []).entries()) {
        await queryWithClient(
          client,
          `INSERT INTO product_images (product_id, media_id, is_primary, sort_order)
           VALUES ($1, $2, $3, $4)`,
          [
            created.id,
            image.mediaId,
            explicitPrimary === -1 ? index === 0 : index === explicitPrimary,
            image.sortOrder ?? index,
          ],
        )
      }
    })

    const created = await getProductBySlug(body.slug, false)
    if (!created) throw new Error('Produit créé introuvable')
    reply.code(201)
    return created
  })

  app.patch('/:id', async (request) => {
    const { id } = idParamSchema.parse(request.params)
    const body = productUpdateSchema.parse(request.body)
    const updates: string[] = []
    const values: unknown[] = []

    const fields: Array<[keyof typeof body, string]> = [
      ['categoryId', 'category_id'],
      ['slug', 'slug'],
      ['nameFr', 'name_fr'],
      ['nameEn', 'name_en'],
      ['descriptionFr', 'description_fr'],
      ['descriptionEn', 'description_en'],
      ['isActive', 'is_active'],
      ['isFeatured', 'is_featured'],
      ['sortOrder', 'sort_order'],
    ]

    for (const [key, column] of fields) {
      if (body[key] !== undefined) {
        values.push(body[key])
        updates.push(`${column} = $${values.length}`)
      }
    }
    if (updates.length === 0) throw new BadRequestError('Aucun champ à modifier')

    values.push(id)
    const row = await queryOne<{ id: number; slug: string }>(
      `UPDATE products SET ${updates.join(', ')}
       WHERE id = $${values.length}
       RETURNING id, slug`,
      values,
    )
    if (!row) throw new NotFoundError('Produit')
    const product = await getProductBySlug(row.slug, false)
    if (!product) throw new NotFoundError('Produit')
    return product
  })

  app.delete('/:id', async (request, reply) => {
    const { id } = idParamSchema.parse(request.params)
    const row = await queryOne<{ id: number }>(
      `UPDATE products SET is_active = false WHERE id = $1 RETURNING id`,
      [id],
    )
    if (!row) throw new NotFoundError('Produit')
    reply.code(204).send()
  })

  app.post('/:id/variants', async (request, reply) => {
    const { id } = idParamSchema.parse(request.params)
    const body = variantInputSchema.parse(request.body)
    const variant = await queryOne(
      `INSERT INTO product_variants (
        product_id, code, label_fr, label_en, price_ariary, stock_quantity, is_active, sort_order
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *`,
      [
        id,
        body.code,
        body.labelFr,
        body.labelEn ?? null,
        body.priceAriary,
        body.stockQuantity ?? null,
        body.isActive ?? true,
        body.sortOrder ?? 0,
      ],
    )
    reply.code(201)
    return variant
  })

  app.patch('/:id/variants/:variantId', async (request) => {
    const { id, variantId } = variantParamSchema.parse(request.params)
    const body = variantUpdateSchema.parse(request.body)
    const fields: Array<[keyof typeof body, string]> = [
      ['code', 'code'],
      ['labelFr', 'label_fr'],
      ['labelEn', 'label_en'],
      ['priceAriary', 'price_ariary'],
      ['stockQuantity', 'stock_quantity'],
      ['isActive', 'is_active'],
      ['sortOrder', 'sort_order'],
    ]
    const updates: string[] = []
    const values: unknown[] = []
    for (const [key, column] of fields) {
      if (body[key] !== undefined) {
        values.push(body[key])
        updates.push(`${column} = $${values.length}`)
      }
    }
    if (updates.length === 0) throw new BadRequestError('Aucun champ à modifier')
    values.push(id, variantId)
    const row = await queryOne(
      `UPDATE product_variants SET ${updates.join(', ')}
       WHERE product_id = $${values.length - 1} AND id = $${values.length}
       RETURNING *`,
      values,
    )
    if (!row) throw new NotFoundError('Variante')
    return row
  })

  app.delete('/:id/variants/:variantId', async (request, reply) => {
    const { id, variantId } = variantParamSchema.parse(request.params)
    const row = await queryOne<{ id: number }>(
      `UPDATE product_variants SET is_active = false
       WHERE product_id = $1 AND id = $2 RETURNING id`,
      [id, variantId],
    )
    if (!row) throw new NotFoundError('Variante')
    reply.code(204).send()
  })

  app.post('/:id/images', async (request, reply) => {
    const { id } = idParamSchema.parse(request.params)
    const body = productImageInputSchema.parse(request.body)
    await withTransaction(async (client) => {
      if (body.isPrimary) {
        await queryWithClient(
          client,
          `UPDATE product_images SET is_primary = false WHERE product_id = $1`,
          [id],
        )
      }
      await queryWithClient(
        client,
        `INSERT INTO product_images (product_id, media_id, is_primary, sort_order)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (product_id, media_id)
         DO UPDATE SET is_primary = EXCLUDED.is_primary, sort_order = EXCLUDED.sort_order`,
        [id, body.mediaId, body.isPrimary ?? false, body.sortOrder ?? 0],
      )
    })
    reply.code(201).send()
  })

  app.patch('/:id/images/:mediaId', async (request) => {
    const { id, mediaId } = imageParamSchema.parse(request.params)
    const body = productImageUpdateSchema.parse(request.body)
    await withTransaction(async (client) => {
      if (body.isPrimary) {
        await queryWithClient(
          client,
          `UPDATE product_images SET is_primary = false WHERE product_id = $1`,
          [id],
        )
      }
      const updates: string[] = []
      const values: unknown[] = []
      if (body.isPrimary !== undefined) {
        values.push(body.isPrimary)
        updates.push(`is_primary = $${values.length}`)
      }
      if (body.sortOrder !== undefined) {
        values.push(body.sortOrder)
        updates.push(`sort_order = $${values.length}`)
      }
      if (updates.length === 0) throw new BadRequestError('Aucun champ à modifier')
      values.push(id, mediaId)
      const row = await queryOneWithClient<{ product_id: number }>(
        client,
        `UPDATE product_images SET ${updates.join(', ')}
         WHERE product_id = $${values.length - 1} AND media_id = $${values.length}
         RETURNING product_id`,
        values,
      )
      if (!row) throw new NotFoundError('Image produit')
    })
    const slug = await productSlugById(id)
    const product = await getProductBySlug(slug, false)
    if (!product) throw new NotFoundError('Produit')
    return product
  })

  app.delete('/:id/images/:mediaId', async (request, reply) => {
    const { id, mediaId } = imageParamSchema.parse(request.params)
    const row = await queryOne<{ product_id: number }>(
      `DELETE FROM product_images
       WHERE product_id = $1 AND media_id = $2 RETURNING product_id`,
      [id, mediaId],
    )
    if (!row) throw new NotFoundError('Image produit')
    reply.code(204).send()
  })

  // NOUVEAU : options Couleur/Forme propres au produit (surcharges + héritage global).
  app.get('/:id/choices', async (request) => {
    const { id } = idParamSchema.parse(request.params)
    await productSlugById(id)
    return getProductChoiceConfig(id)
  })

  app.put('/:id/choices/:kind', async (request) => {
    const { id, kind } = productChoiceKindParamSchema.parse(request.params)
    const body = productChoiceReplaceSchema.parse(request.body)
    await productSlugById(id)
    const options = body.options.map((option, index) => ({
      labelFr: option.labelFr,
      labelEn: option.labelEn ?? null,
      sortOrder: option.sortOrder ?? index,
      isActive: option.isActive ?? true,
    }))
    await replaceProductChoices(id, kind, options)
    return getProductChoiceConfig(id)
  })

  app.delete('/:id/choices/:kind', async (request, reply) => {
    const { id, kind } = productChoiceKindParamSchema.parse(request.params)
    await productSlugById(id)
    await resetProductChoices(id, kind)
    reply.code(204).send()
  })
}
