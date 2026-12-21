// suivi admin des demandes de devis.
import type { FastifyPluginAsync } from 'fastify'
import { authenticate } from '../../lib/auth.js'
import { idParamSchema } from '../../schemas/catalog.js'
import { quoteListQuerySchema, quoteUpdateSchema } from '../../schemas/quotes.js'
import { archiveQuote, getQuoteById, listAllQuotes, listQuotes, updateQuote } from '../../services/quotes.js'

function csvEscape(value: unknown): string {
  const text = value === null || value === undefined ? '' : String(value)
  if (/[",\n;]/.test(text)) return `"${text.replace(/"/g, '""')}"`
  return text
}

export const adminQuoteRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('preHandler', authenticate)

  app.get('/', async (request) => {
    return listQuotes(quoteListQuerySchema.parse(request.query))
  })

  // NOUVEAU : export CSV.
  app.get('/export', async (request, reply) => {
    const filters = quoteListQuerySchema.parse(request.query)
    const quotes = await listAllQuotes(filters)
    const header = [
      'reference','statut','date_creation','nom','societe','email','telephone',
      'type_evenement','date_evenement','lieu','invites','budget','prestations','message','note_admin',
    ]
    const rows = quotes.map((q) => [
      q.reference, q.status, q.createdAt, q.customerName, q.company ?? '', q.email, q.phone,
      q.eventType ?? '', q.eventDate ?? '', q.location ?? '', q.guestCount ?? '', q.budget ?? '',
      q.services.join(' | '), q.message, q.adminNote ?? '',
    ])
    const csv = '\uFEFF' + [header, ...rows].map((row) => row.map(csvEscape).join(';')).join('\n')
    reply
      .header('Content-Type', 'text/csv; charset=utf-8')
      .header('Content-Disposition', 'attachment; filename="devis-export.csv"')
      .send(csv)
  })

  app.get('/:id', async (request) => {
    const { id } = idParamSchema.parse(request.params)
    return getQuoteById(id)
  })

  app.patch('/:id', async (request) => {
    const { id } = idParamSchema.parse(request.params)
    const adminUserId = request.admin?.id
    return updateQuote(id, quoteUpdateSchema.parse(request.body), adminUserId)
  })

  app.delete('/:id', async (request, reply) => {
    const { id } = idParamSchema.parse(request.params)
    const adminUserId = request.admin?.id
    await archiveQuote(id, adminUserId)
    reply.code(204).send()
  })
}
