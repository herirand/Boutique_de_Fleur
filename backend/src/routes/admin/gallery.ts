// NOUVEAU : gestion admin des images de galerie et de leurs emplacements.
import type { FastifyPluginAsync } from 'fastify'
import { query, queryOne } from '../../db/query.js'
import { authenticate } from '../../lib/auth.js'
import { BadRequestError, NotFoundError } from '../../lib/app.error.js'
import {
  galleryCreateSchema,
  galleryUpdateSchema,
  idParamSchema,
} from '../../schemas/catalog.js'

const gallerySelect = `SELECT gi.id, gi.media_id, gi.placement, gi.sort_order, gi.is_published,
                              gi.created_at, gi.updated_at,
                              m.storage_path, m.original_filename, m.mime_type,
                              m.alt_fr, m.alt_en, m.caption_fr, m.caption_en
                       FROM gallery_images gi
                       JOIN media m ON m.id = gi.media_id`

export const adminGalleryRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('preHandler', authenticate)

  app.get('/', async () => {
    return query(`${gallerySelect} ORDER BY gi.placement, gi.sort_order, gi.id`)
  })

  app.post('/', async (request, reply) => {
    const body = galleryCreateSchema.parse(request.body)
    const row = await queryOne<{ id: number }>(
      `INSERT INTO gallery_images (media_id, placement, sort_order, is_published)
       VALUES ($1, $2, $3, $4)
       RETURNING id`,
      [body.mediaId, body.placement, body.sortOrder ?? 0, body.isPublished ?? true],
    )
    if (!row) throw new Error('Création de la galerie impossible')
    const created = await queryOne(`${gallerySelect} WHERE gi.id = $1`, [row.id])
    if (!created) throw new NotFoundError('Image de galerie')
    reply.code(201)
    return created
  })

  app.patch('/:id', async (request) => {
    const { id } = idParamSchema.parse(request.params)
    const body = galleryUpdateSchema.parse(request.body)
    const updates: string[] = []
    const values: unknown[] = []
    if (body.placement !== undefined) {
      values.push(body.placement)
      updates.push(`placement = $${values.length}`)
    }
    if (body.sortOrder !== undefined) {
      values.push(body.sortOrder)
      updates.push(`sort_order = $${values.length}`)
    }
    if (body.isPublished !== undefined) {
      values.push(body.isPublished)
      updates.push(`is_published = $${values.length}`)
    }
    if (updates.length === 0) throw new BadRequestError('Aucun champ à modifier')

    values.push(id)
    const row = await queryOne<{ id: number }>(
      `UPDATE gallery_images SET ${updates.join(', ')}
       WHERE id = $${values.length}
       RETURNING id`,
      values,
    )
    if (!row) throw new NotFoundError('Image de galerie')
    return queryOne(`${gallerySelect} WHERE gi.id = $1`, [id])
  })

  app.delete('/:id', async (request, reply) => {
    const { id } = idParamSchema.parse(request.params)
    const row = await queryOne<{ id: number }>(
      `DELETE FROM gallery_images WHERE id = $1 RETURNING id`,
      [id],
    )
    if (!row) throw new NotFoundError('Image de galerie')
    reply.code(204).send()
  })
}
