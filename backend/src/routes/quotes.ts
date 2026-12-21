// réception publique des demandes de devis/contact avec fichiers.
import { createWriteStream } from 'node:fs'
import { mkdir, stat, unlink } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { extname, join, resolve } from 'node:path'
import { pipeline } from 'node:stream/promises'
import type { FastifyPluginAsync } from 'fastify'
import { env } from '../config/env.js'
import { UPLOAD_DIR } from '../config/path.js'
import { BadRequestError } from '../lib/app.error.js'
import { quoteCreateSchema } from '../schemas/quotes.js'
import { createQuote, type QuoteUpload } from '../services/quotes.js'

const allowedMimeTypes = new Set([
  'image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif', 'application/pdf',
])
const maxFiles = 5
const mimeExtensions: Record<string, string> = {
  'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp',
  'image/avif': '.avif', 'image/gif': '.gif', 'application/pdf': '.pdf',
}

function cleanupPath(storagePath: string): string {
  return resolve(UPLOAD_DIR, storagePath.replace(/^\/uploads\//, ''))
}
async function cleanupFiles(files: QuoteUpload[]): Promise<void> {
  await Promise.all(files.map((file) => unlink(cleanupPath(file.storagePath)).catch(() => undefined)))
}

// NOUVEAU : notification webhook optionnelle (fire-and-forget, n'empêche pas la création).
async function notifyQuoteCreated(payload: Record<string, unknown>) {
  const url = env.QUOTE_WEBHOOK_URL
  if (!url) return
  try {
    await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
  } catch (error) {
    console.error('[quote-webhook] échec notification', error)
  }
}

export const quoteRoutes: FastifyPluginAsync = async (app) => {
  app.post('/', {
    config: {
      rateLimit: { max: env.QUOTE_RATE_LIMIT_MAX, timeWindow: env.QUOTE_RATE_LIMIT_WINDOW },
    },
    schema: { tags: ['quotes'] },
  }, async (request, reply) => {
    if (!request.isMultipart()) {
      const body = quoteCreateSchema.parse(request.body)
      const quote = await createQuote(body, [])
      void notifyQuoteCreated({ reference: quote.reference, email: quote.email, phone: quote.phone, eventType: quote.eventType, createdAt: quote.createdAt })
      reply.code(201)
      return { id: quote.id, reference: quote.reference, status: quote.status, createdAt: quote.createdAt }
    }

    const fields: Record<string, string> = {}
    const services: string[] = []
    const files: QuoteUpload[] = []
    const directory = join(UPLOAD_DIR, 'quotes')
    await mkdir(directory, { recursive: true })

    try {
      for await (const part of request.parts()) {
        if (part.type === 'field') {
          const value = String(part.value ?? '').trim()
          if (part.fieldname === 'services' || part.fieldname === 'services[]') {
            if (value) services.push(value)
          } else {
            fields[part.fieldname] = value
          }
          continue
        }
        if (files.length >= maxFiles) {
          part.file.resume()
          throw new BadRequestError(`Maximum ${maxFiles} fichiers autorisés`, 'TOO_MANY_FILES')
        }
        if (!allowedMimeTypes.has(part.mimetype)) {
          part.file.resume()
          throw new BadRequestError('Format de fichier non supporté', 'INVALID_MIME_TYPE')
        }
        const extension = extname(part.filename ?? '').toLowerCase() || mimeExtensions[part.mimetype] || '.bin'
        const filename = `${randomUUID()}${extension}`
        const destination = join(directory, filename)
        await pipeline(part.file, createWriteStream(destination))
        if (part.file.truncated) {
          await unlink(destination).catch(() => undefined)
          throw new BadRequestError('Fichier trop volumineux', 'FILE_TOO_LARGE')
        }
        const fileStat = await stat(destination)
        files.push({ storagePath: `/uploads/quotes/${filename}`, originalFilename: part.filename ?? filename, mimeType: part.mimetype, byteSize: fileStat.size })
      }

      const body = quoteCreateSchema.parse({
        customerName: fields.customerName, company: fields.company, email: fields.email, phone: fields.phone,
        eventType: fields.eventType, eventDate: fields.eventDate, location: fields.location,
        guestCount: fields.guestCount, budget: fields.budget, services, message: fields.message, consent: fields.consent,
      })
      const quote = await createQuote(body, files)
      void notifyQuoteCreated({ reference: quote.reference, email: quote.email, phone: quote.phone, eventType: quote.eventType, createdAt: quote.createdAt })
      reply.code(201)
      return { id: quote.id, reference: quote.reference, status: quote.status, createdAt: quote.createdAt }
    } catch (error) {
      await cleanupFiles(files)
      throw error
    }
  })
}
