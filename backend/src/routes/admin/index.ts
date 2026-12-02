// NOUVEAU : agrégation des routes d'administration.
import type { FastifyPluginAsync } from 'fastify'
import { adminCategoryRoutes } from './categories.js'
import { adminContactOptionRoutes } from './contact-options.js'
import { adminContentPageRoutes } from './content-pages.js'
import { adminDeliveryRoutes } from './delivery.js'
import { adminFaqRoutes } from './faqs.js'
import { adminGalleryRoutes } from './gallery.js'
import { adminMediaRoutes } from './media.js'
import { adminOrderRoutes } from './orders.js'
import { adminProductRoutes } from './products.js'
import { adminQuoteRoutes } from './quotes.js'
import { adminSeasonalRoutes } from './seasonal.js'
import { adminSettingsRoutes } from './settings.js'
import { adminUserRoutes } from './users.js'

export const adminRoutes: FastifyPluginAsync = async (app) => {
  await app.register(adminUserRoutes, { prefix: '/users' })
  await app.register(adminCategoryRoutes, { prefix: '/categories' })
  await app.register(adminProductRoutes, { prefix: '/products' })
  await app.register(adminMediaRoutes, { prefix: '/media' })
  await app.register(adminGalleryRoutes, { prefix: '/gallery' })
  await app.register(adminFaqRoutes, { prefix: '/faqs' })
  await app.register(adminContactOptionRoutes, { prefix: '/contact-options' })
  await app.register(adminContentPageRoutes, { prefix: '/content-pages' })
  await app.register(adminDeliveryRoutes, { prefix: '/delivery' })
  await app.register(adminSeasonalRoutes, { prefix: '/seasonal' })
  await app.register(adminSettingsRoutes, { prefix: '/settings' })
  await app.register(adminOrderRoutes, { prefix: '/orders' })
  await app.register(adminQuoteRoutes, { prefix: '/quotes' })
}
