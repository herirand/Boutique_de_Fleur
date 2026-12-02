// NOUVEAU : CRUD admin de la FAQ bilingue.
import { createCrudRoutes } from '../../lib/crud.js'
import { faqCreateSchema, faqUpdateSchema } from '../../schemas/catalog.js'

export const adminFaqRoutes = createCrudRoutes({
  table: 'faqs',
  columns: ['question_fr', 'question_en', 'answer_fr', 'answer_en', 'sort_order', 'is_published'],
  createSchema: faqCreateSchema,
  updateSchema: faqUpdateSchema,
  orderBy: 'sort_order, id',
  softDelete: { column: 'is_published', value: false },
})
