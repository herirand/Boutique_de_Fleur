// lecture et mise à jour des réglages uniques du site.
import type { FastifyPluginAsync } from 'fastify'
import { queryOne } from '../../db/query.js'
import { authenticate } from '../../lib/auth.js'
import { BadRequestError, NotFoundError } from '../../lib/app.error.js'
import { settingsUpdateSchema } from '../../schemas/catalog.js'
import { getSettings } from '../../services/catalog.js'

export const adminSettingsRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('preHandler', authenticate)

  app.get('/', async () => {
    const settings = await getSettings()
    if (!settings) throw new NotFoundError('Réglages')
    return settings
  })

  app.patch('/', async (request) => {
    const body = settingsUpdateSchema.parse(request.body)
    const fields: Array<[keyof typeof body, string]> = [
      ['shopName', 'shop_name'],
      ['address', 'address'],
      ['hoursFr', 'hours_fr'],
      ['hoursEn', 'hours_en'],
      ['instagram', 'instagram'],
      ['facebook', 'facebook'],
      ['whatsappNumber', 'whatsapp_number'],
      ['email', 'email'],
      // NOUVEAU : coordonnées MVola.
      ['mvolaNumber', 'mvola_number'],
      ['mvolaName', 'mvola_name'],
      ['currency', 'currency'],
      ['vasePriceAriary', 'vase_price_ariary'],
      ['surMesureMinAriary', 'sur_mesure_min_ariary'],
      ['pickupFree', 'pickup_free'],
      ['defaultLocale', 'default_locale'],
    ]
    const updates: string[] = []
    const values: unknown[] = []
    for (const [key, column] of fields) {
      if (body[key] !== undefined) {
        values.push(body[key])
        updates.push(`${column} = $${values.length}`)
      }
    }
    if (updates.length === 0) throw new BadRequestError('Aucun champ à modifier')

    const settings = await queryOne(
      `UPDATE site_settings SET ${updates.join(', ')} WHERE id = 1 RETURNING *`,
      values,
    )
    if (!settings) throw new NotFoundError('Réglages')
    return settings
  })
}
