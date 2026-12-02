// NOUVEAU : CRUD admin des catégories.
import { createCrudRoutes } from '../../lib/crud.js'
import { categoryCreateSchema, categoryUpdateSchema } from '../../schemas/catalog.js'

export const adminCategoryRoutes = createCrudRoutes({
  table: 'categories',
  columns: ['slug', 'label_fr', 'label_en', 'description_fr', 'description_en', 'sort_order', 'is_active'],
  createSchema: categoryCreateSchema,
  updateSchema: categoryUpdateSchema,
  orderBy: 'sort_order, label_fr',
  softDelete: { column: 'is_active', value: false },
})
