// NOUVEAU : suivi admin des commandes, statuts et paiements.
import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { authenticate } from '../../lib/auth.js'
import { idParamSchema } from '../../schemas/catalog.js'
import {
  orderListQuerySchema,
  orderPaymentUpdateSchema,
  orderStatusUpdateSchema,
} from '../../schemas/orders.js'
import {
  getOrderById,
  getOrderByNumber,
  listOrders,
  updateOrderPayment,
  updateOrderStatus,
} from '../../services/orders.js'

const orderNumberParamSchema = z.object({
  orderNumber: z.string().trim().min(1).max(50),
})

export const adminOrderRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('preHandler', authenticate)

  app.get('/', async (request) => {
    return listOrders(orderListQuerySchema.parse(request.query))
  })

  app.get('/by-number/:orderNumber', async (request) => {
    const { orderNumber } = orderNumberParamSchema.parse(request.params)
    return getOrderByNumber(orderNumber)
  })

  app.get('/:id', async (request) => {
    const { id } = idParamSchema.parse(request.params)
    return getOrderById(id)
  })

  app.patch('/:id/status', async (request) => {
    const { id } = idParamSchema.parse(request.params)
    const body = orderStatusUpdateSchema.parse(request.body)
    return updateOrderStatus(id, body, request.admin.id)
  })

  app.patch('/:id/payment', async (request) => {
    const { id } = idParamSchema.parse(request.params)
    const body = orderPaymentUpdateSchema.parse(request.body)
    return updateOrderPayment(id, body)
  })
}
