// NOUVEAU : CRUD admin des pages de contenu.
import { createCrudRoutes } from '../../lib/crud.js'
import { contentPageCreateSchema, contentPageUpdateSchema } from '../../schemas/catalog.js'

export const adminContentPageRoutes = createCrudRoutes({
  table: 'content_pages',
  columns: ['slug', 'title_fr', 'title_en', 'body_fr', 'body_en', 'is_published'],
  createSchema: contentPageCreateSchema,
  updateSchema: contentPageUpdateSchema,
  orderBy: 'slug',
  softDelete: { column: 'is_published', value: false },
})
