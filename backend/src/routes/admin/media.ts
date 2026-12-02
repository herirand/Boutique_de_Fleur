// NOUVEAU : upload et gestion des médias image.
import { createWriteStream } from 'node:fs'
import { mkdir, stat, unlink } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { extname, join, resolve } from 'node:path'
import { pipeline } from 'node:stream/promises'
import type { FastifyPluginAsync } from 'fastify'
import { UPLOAD_DIR } from '../../config/path.js'
import { query, queryOne } from '../../db/query.js'
import { authenticate } from '../../lib/auth.js'
import { BadRequestError, ConflictError, NotFoundError } from '../../lib/app.error.js'
import { idParamSchema, mediaUpdateSchema } from '../../schemas/catalog.js'
import type { Media } from '../../types/domain.js'

const allowedMimeTypes = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
  'image/gif',
])

const mediaSelect = `SELECT id, storage_path, original_filename, mime_type, width, height,
                            byte_size, alt_fr, alt_en, caption_fr, caption_en,
                            created_by, created_at, updated_at
                     FROM media`

export const adminMediaRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('preHandler', authenticate)

  app.get('/', async () => {
    return query<Media>(`${mediaSelect} ORDER BY created_at DESC`)
  })

  app.post('/upload', async (request, reply) => {
    const file = await request.file()
    if (!file) throw new BadRequestError('Aucun fichier reçu', 'FILE_REQUIRED')
    if (!allowedMimeTypes.has(file.mimetype)) {
      throw new BadRequestError('Format image non supporté', 'INVALID_MIME_TYPE')
    }

    const directory = join(UPLOAD_DIR, 'media')
    await mkdir(directory, { recursive: true })

    const extension = extname(file.filename).toLowerCase() || '.jpg'
    const filename = `${randomUUID()}${extension}`
    const destination = join(directory, filename)
    const storagePath = `/uploads/media/${filename}`

    await pipeline(file.file, createWriteStream(destination))

    if (file.file.truncated) {
      await unlink(destination).catch(() => undefined)
      throw new BadRequestError('Fichier trop volumineux', 'FILE_TOO_LARGE')
    }

    const fileStat = await stat(destination)
    try {
      const media = await queryOne<Media>(
        `INSERT INTO media (storage_path, original_filename, mime_type, byte_size, created_by)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, storage_path, original_filename, mime_type, width, height,
                   byte_size, alt_fr, alt_en, caption_fr, caption_en,
                   created_by, created_at, updated_at`,
        [storagePath, file.filename, file.mimetype, fileStat.size, request.admin.id],
      )
      reply.code(201)
      return media
    } catch (error) {
      await unlink(destination).catch(() => undefined)
      throw error
    }
  })

  app.patch('/:id', async (request) => {
    const { id } = idParamSchema.parse(request.params)
    const body = mediaUpdateSchema.parse(request.body)
    const updates: string[] = []
    const values: unknown[] = []

    for (const [key, column] of [
      ['altFr', 'alt_fr'],
      ['altEn', 'alt_en'],
      ['captionFr', 'caption_fr'],
      ['captionEn', 'caption_en'],
    ] as const) {
      if (body[key] !== undefined) {
        values.push(body[key])
        updates.push(`${column} = $${values.length}`)
      }
    }
    if (updates.length === 0) throw new BadRequestError('Aucun champ à modifier')

    values.push(id)
    const media = await queryOne<Media>(
      `UPDATE media SET ${updates.join(', ')}
       WHERE id = $${values.length}
       RETURNING id, storage_path, original_filename, mime_type, width, height,
                 byte_size, alt_fr, alt_en, caption_fr, caption_en,
                 created_by, created_at, updated_at`,
      values,
    )
    if (!media) throw new NotFoundError('Média')
    return media
  })

  app.delete('/:id', async (request, reply) => {
    const { id } = idParamSchema.parse(request.params)
    let media: { storagePath: string } | null
    try {
      media = await queryOne<{ storagePath: string }>(
        `DELETE FROM media WHERE id = $1 RETURNING storage_path`,
        [id],
      )
    } catch (error) {
      if ((error as { code?: string }).code === '23503') {
        throw new ConflictError('Ce média est encore utilisé par un produit ou une galerie', 'MEDIA_IN_USE')
      }
      throw error
    }
    if (!media) throw new NotFoundError('Média')

    const mediaRoot = resolve(UPLOAD_DIR, 'media')
    const filePath = resolve(UPLOAD_DIR, media.storagePath.replace(/^\/uploads\//, ''))
    if (filePath.startsWith(mediaRoot)) {
      await unlink(filePath).catch(() => undefined)
    }
    reply.code(204).send()
  })
}
