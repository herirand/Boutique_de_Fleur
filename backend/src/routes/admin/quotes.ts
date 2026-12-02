// NOUVEAU : suivi admin des demandes de devis.
import type { FastifyPluginAsync } from 'fastify'
import { authenticate } from '../../lib/auth.js'
import { idParamSchema } from '../../schemas/catalog.js'
import { quoteListQuerySchema, quoteUpdateSchema } from '../../schemas/quotes.js'
import { archiveQuote, getQuoteById, listQuotes, updateQuote } from '../../services/quotes.js'

export const adminQuoteRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('preHandler', authenticate)

  app.get('/', async (request) => {
    return listQuotes(quoteListQuerySchema.parse(request.query))
  })

  app.get('/:id', async (request) => {
    const { id } = idParamSchema.parse(request.params)
    return getQuoteById(id)
  })

  app.patch('/:id', async (request) => {
    const { id } = idParamSchema.parse(request.params)
    return updateQuote(id, quoteUpdateSchema.parse(request.body))
  })

  app.delete('/:id', async (request, reply) => {
    const { id } = idParamSchema.parse(request.params)
    await archiveQuote(id)
    reply.code(204).send()
  })
}
