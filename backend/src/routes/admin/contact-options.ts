// CRUD admin des types d'événement et services de contact.
import type { FastifyPluginAsync } from 'fastify'
import { query, queryOne } from '../../db/query.js'
import { BadRequestError, NotFoundError } from '../../lib/app.error.js'
import { authenticate } from '../../lib/auth.js'
import { createCrudRoutes } from '../../lib/crud.js'
import {
  contactOptionCreateSchema,
  contactOptionUpdateSchema,
  contactPriceOptionCreateSchema,
  contactPriceOptionUpdateSchema,
  serviceIdParamSchema,
  servicePriceOptionParamSchema,
} from '../../schemas/catalog.js'

const eventTypes = createCrudRoutes({
  table: 'contact_event_types',
  columns: ['label_fr', 'label_en', 'sort_order', 'is_active'],
  createSchema: contactOptionCreateSchema,
  updateSchema: contactOptionUpdateSchema,
  orderBy: 'sort_order, label_fr',
  softDelete: { column: 'is_active', value: false },
})

const services = createCrudRoutes({
  table: 'contact_services',
  columns: ['label_fr', 'label_en', 'sort_order', 'is_active', 'price_ariary'],
  createSchema: contactOptionCreateSchema,
  updateSchema: contactOptionUpdateSchema,
  orderBy: 'sort_order, label_fr',
  softDelete: { column: 'is_active', value: false },
})

const priceOptionSelect = `SELECT id, service_id, price_ariary, sort_order, is_active, created_at, updated_at
                           FROM contact_service_price_options`

export const adminContactOptionRoutes: FastifyPluginAsync = async (app) => {
  await app.register(eventTypes, { prefix: '/event-types' })
  await app.register(services, { prefix: '/services' })

  // NOUVEAU : gestion des montants multiples propres à une prestation.

  app.get(
    '/services/:serviceId/price-options',
    { preHandler: authenticate, schema: { tags: ['admin'] } },
    async (request) => {
      const { serviceId } = serviceIdParamSchema.parse(request.params)
      return query(
        `${priceOptionSelect}
         WHERE service_id = $1
         ORDER BY sort_order, price_ariary`,
        [serviceId],
      )
    },
  )

  app.post(
    '/services/:serviceId/price-options',
    { preHandler: authenticate, schema: { tags: ['admin'] } },
    async (request, reply) => {
      const { serviceId } = serviceIdParamSchema.parse(request.params)
      const body = contactPriceOptionCreateSchema.parse(request.body)

      const service = await queryOne<{ id: number }>(
        `SELECT id FROM contact_services WHERE id = $1`,
        [serviceId],
      )
      if (!service) throw new NotFoundError('Prestation')

      const row = await queryOne(
        `INSERT INTO contact_service_price_options (service_id, price_ariary, sort_order, is_active)
         VALUES ($1, $2, $3, $4)
         RETURNING id, service_id, price_ariary, sort_order, is_active, created_at, updated_at`,
        [serviceId, body.priceAriary, body.sortOrder ?? 0, body.isActive ?? true],
      )
      reply.code(201)
      return row
    },
  )

  app.patch(
    '/services/:serviceId/price-options/:id',
    { preHandler: authenticate, schema: { tags: ['admin'] } },
    async (request) => {
      const { serviceId, id } = servicePriceOptionParamSchema.parse(request.params)
      const body = contactPriceOptionUpdateSchema.parse(request.body)

      const assignments: string[] = []
      const values: unknown[] = []
      if (body.priceAriary !== undefined) {
        values.push(body.priceAriary)
        assignments.push(`price_ariary = $${values.length}`)
      }
      if (body.sortOrder !== undefined) {
        values.push(body.sortOrder)
        assignments.push(`sort_order = $${values.length}`)
      }
      if (body.isActive !== undefined) {
        values.push(body.isActive)
        assignments.push(`is_active = $${values.length}`)
      }
      if (assignments.length === 0) throw new BadRequestError('Aucun champ à modifier')

      values.push(id, serviceId)
      const row = await queryOne(
        `UPDATE contact_service_price_options
         SET ${assignments.join(', ')}
         WHERE id = $${values.length - 1} AND service_id = $${values.length}
         RETURNING id, service_id, price_ariary, sort_order, is_active, created_at, updated_at`,
        values,
      )
      if (!row) throw new NotFoundError('Montant')
      return row
    },
  )

  app.delete(
    '/services/:serviceId/price-options/:id',
    { preHandler: authenticate, schema: { tags: ['admin'] } },
    async (request, reply) => {
      const { serviceId, id } = servicePriceOptionParamSchema.parse(request.params)
      const row = await queryOne<{ id: number }>(
        `DELETE FROM contact_service_price_options
         WHERE id = $1 AND service_id = $2
         RETURNING id`,
        [id, serviceId],
      )
      if (!row) throw new NotFoundError('Montant')
      reply.code(204).send()
    },
  )
}
