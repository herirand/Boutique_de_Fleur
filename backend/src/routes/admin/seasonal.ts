// NOUVEAU : gestion admin des sélections saisonnières.
import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { queryOne, queryWithClient, withTransaction } from '../../db/query.js'
import { authenticate } from '../../lib/auth.js'
import { NotFoundError } from '../../lib/app.error.js'
import { seasonParamSchema, seasonalReplaceSchema } from '../../schemas/catalog.js'
import { listSeasonalProducts } from '../../services/catalog.js'

const seasons = ['printemps', 'ete', 'automne', 'hiver'] as const

const seasonProductParamSchema = z.object({
  season: z.enum(seasons),
  productId: z.coerce.number().int().positive(),
})

export const adminSeasonalRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('preHandler', authenticate)

  app.get('/', async () => {
    const entries = await Promise.all(
      seasons.map(async (season) => ({
        season,
        products: await listSeasonalProducts(season),
      })),
    )
    return entries
  })

  app.put('/:season', async (request) => {
    const { season } = seasonParamSchema.parse(request.params)
    const body = seasonalReplaceSchema.parse(request.body)
    const productIds = [...new Set(body.productIds)]

    await withTransaction(async (client) => {
      await queryWithClient(client, `DELETE FROM seasonal_products WHERE season = $1`, [season])
      for (const [index, productId] of productIds.entries()) {
        await queryWithClient(
          client,
          `INSERT INTO seasonal_products (season, product_id, sort_order)
           VALUES ($1, $2, $3)`,
          [season, productId, index],
        )
      }
    })
    return listSeasonalProducts(season)
  })

  app.delete('/:season/:productId', async (request, reply) => {
    const { season, productId } = seasonProductParamSchema.parse(request.params)
    const row = await queryOne<{ product_id: number }>(
      `DELETE FROM seasonal_products
       WHERE season = $1 AND product_id = $2
       RETURNING product_id`,
      [season, productId],
    )
    if (!row) throw new NotFoundError('Sélection saisonnière')
    reply.code(204).send()
  })
}
