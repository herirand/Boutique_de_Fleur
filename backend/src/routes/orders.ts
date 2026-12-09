// création publique des commandes invitées.
import type { FastifyPluginAsync } from 'fastify'
import {
  orderCreateSchema,
  orderEmailLookupSchema,
  orderLookupSchema,
} from '../schemas/orders.js'
import {
  createOrder,
  getOrderForCustomer,
  listCustomerOrders,
} from '../services/orders.js'

export const orderRoutes: FastifyPluginAsync = async (app) => {
  app.post('/', { schema: { tags: ['orders'] } }, async (request, reply) => {
    const body = orderCreateSchema.parse(request.body)
    const order = await createOrder(body)
    reply.code(201)
    return order
  })

  // récupération d'une commande après checkout ou rechargement.
  app.post('/lookup', { schema: { tags: ['orders'] } }, async (request) => {
    const body = orderLookupSchema.parse(request.body)
    return getOrderForCustomer(body.orderNumber, body.email)
  })

  // NOUVEAU : suivi public par e-mail seul ; référence facultative.
  app.post('/my-orders', { schema: { tags: ['orders'] } }, async (request) => {
    const body = orderEmailLookupSchema.parse(request.body)
    return listCustomerOrders(body)
  })
}
