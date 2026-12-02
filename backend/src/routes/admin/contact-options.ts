// NOUVEAU : CRUD admin des types d'événement et services de contact.
import type { FastifyPluginAsync } from 'fastify'
import { createCrudRoutes } from '../../lib/crud.js'
import {
  contactOptionCreateSchema,
  contactOptionUpdateSchema,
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
  columns: ['label_fr', 'label_en', 'sort_order', 'is_active'],
  createSchema: contactOptionCreateSchema,
  updateSchema: contactOptionUpdateSchema,
  orderBy: 'sort_order, label_fr',
  softDelete: { column: 'is_active', value: false },
})

export const adminContactOptionRoutes: FastifyPluginAsync = async (app) => {
  await app.register(eventTypes, { prefix: '/event-types' })
  await app.register(services, { prefix: '/services' })
}
