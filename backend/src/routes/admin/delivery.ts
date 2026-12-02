// NOUVEAU : gestion admin des zones de livraison et de leurs quartiers.
import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { query, queryOne } from '../../db/query.js'
import { authenticate } from '../../lib/auth.js'
import { BadRequestError, NotFoundError } from '../../lib/app.error.js'
import {
  deliveryZoneCreateSchema,
  deliveryZoneUpdateSchema,
  idParamSchema,
  neighborhoodCreateSchema,
  neighborhoodUpdateSchema,
} from '../../schemas/catalog.js'
import { listDeliveryZones } from '../../services/catalog.js'

const zoneIdParamSchema = z.object({
  zoneId: z.coerce.number().int().positive(),
})

export const adminDeliveryRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('preHandler', authenticate)

  app.get('/zones', async () => {
    return listDeliveryZones(false)
  })

  app.post('/zones', async (request, reply) => {
    const body = deliveryZoneCreateSchema.parse(request.body)
    const zone = await queryOne(
      `INSERT INTO delivery_zones (slug, name_fr, name_en, fee_ariary, is_active, sort_order)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        body.slug,
        body.nameFr,
        body.nameEn ?? null,
        body.feeAriary ?? null,
        body.isActive ?? true,
        body.sortOrder ?? 0,
      ],
    )
    reply.code(201)
    return zone
  })

  app.patch('/zones/:id', async (request) => {
    const { id } = idParamSchema.parse(request.params)
    const body = deliveryZoneUpdateSchema.parse(request.body)
    const fields: Array<[keyof typeof body, string]> = [
      ['slug', 'slug'],
      ['nameFr', 'name_fr'],
      ['nameEn', 'name_en'],
      ['feeAriary', 'fee_ariary'],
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
    values.push(id)
    const zone = await queryOne(
      `UPDATE delivery_zones SET ${updates.join(', ')}
       WHERE id = $${values.length} RETURNING *`,
      values,
    )
    if (!zone) throw new NotFoundError('Zone de livraison')
    return zone
  })

  app.delete('/zones/:id', async (request, reply) => {
    const { id } = idParamSchema.parse(request.params)
    const zone = await queryOne<{ id: number }>(
      `UPDATE delivery_zones SET is_active = false WHERE id = $1 RETURNING id`,
      [id],
    )
    if (!zone) throw new NotFoundError('Zone de livraison')
    reply.code(204).send()
  })

  app.get('/zones/:zoneId/neighborhoods', async (request) => {
    const { zoneId } = zoneIdParamSchema.parse(request.params)
    return query(
      `SELECT * FROM delivery_neighborhoods
       WHERE zone_id = $1 ORDER BY sort_order, name`,
      [zoneId],
    )
  })

  app.post('/zones/:zoneId/neighborhoods', async (request, reply) => {
    const { zoneId } = zoneIdParamSchema.parse(request.params)
    const body = neighborhoodCreateSchema.parse({ ...request.body as object, zoneId })
    const neighborhood = await queryOne(
      `INSERT INTO delivery_neighborhoods (zone_id, name, is_active, sort_order)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [body.zoneId, body.name, body.isActive ?? true, body.sortOrder ?? 0],
    )
    reply.code(201)
    return neighborhood
  })

  app.patch('/neighborhoods/:id', async (request) => {
    const { id } = idParamSchema.parse(request.params)
    const body = neighborhoodUpdateSchema.parse(request.body)
    const updates: string[] = []
    const values: unknown[] = []
    if (body.name !== undefined) {
      values.push(body.name)
      updates.push(`name = $${values.length}`)
    }
    if (body.isActive !== undefined) {
      values.push(body.isActive)
      updates.push(`is_active = $${values.length}`)
    }
    if (body.sortOrder !== undefined) {
      values.push(body.sortOrder)
      updates.push(`sort_order = $${values.length}`)
    }
    if (updates.length === 0) throw new BadRequestError('Aucun champ à modifier')
    values.push(id)
    const row = await queryOne(
      `UPDATE delivery_neighborhoods SET ${updates.join(', ')}
       WHERE id = $${values.length} RETURNING *`,
      values,
    )
    if (!row) throw new NotFoundError('Quartier')
    return row
  })

  app.delete('/neighborhoods/:id', async (request, reply) => {
    const { id } = idParamSchema.parse(request.params)
    const row = await queryOne<{ id: number }>(
      `UPDATE delivery_neighborhoods SET is_active = false WHERE id = $1 RETURNING id`,
      [id],
    )
    if (!row) throw new NotFoundError('Quartier')
    reply.code(204).send()
  })
}
