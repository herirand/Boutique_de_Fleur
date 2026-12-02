// NOUVEAU : création publique des commandes invitées.
import type { FastifyPluginAsync } from 'fastify'
import { orderCreateSchema, orderLookupSchema } from '../schemas/orders.js'
import { createOrder, getOrderForCustomer } from '../services/orders.js'

export const orderRoutes: FastifyPluginAsync = async (app) => {
  app.post('/', { schema: { tags: ['orders'] } }, async (request, reply) => {
    const body = orderCreateSchema.parse(request.body)
    const order = await createOrder(body)
    reply.code(201)
    return order
  })

  // NOUVEAU : récupération d'une commande après checkout ou rechargement.
  app.post('/lookup', { schema: { tags: ['orders'] } }, async (request) => {
    const body = orderLookupSchema.parse(request.body)
    return getOrderForCustomer(body.orderNumber, body.email)
  })
}
