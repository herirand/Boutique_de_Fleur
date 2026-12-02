// NOUVEAU : création et suivi des demandes de devis.
import { query, queryOne, queryOneWithClient, withTransaction } from '../db/query.js'
import { NotFoundError } from '../lib/app.error.js'
import type { QuoteFile, QuoteRequest, QuoteStatus } from '../types/domain.js'
import type { QuoteCreateInput, QuoteListQuery, QuoteUpdateInput } from '../schemas/quotes.js'

export interface QuoteUpload {
  storagePath: string
  originalFilename: string
  mimeType: string
  byteSize: number
}

interface QuoteRow {
  id: number
  reference: string
  status: QuoteStatus
  customerName: string
  company: string | null
  email: string
  phone: string
  eventType: string | null
  eventDate: string | null
  location: string | null
  guestCount: number | null
  budget: string | null
  services: string[]
  message: string
  consent: boolean
  adminNote: string | null
  createdAt: string
  updatedAt: string
}

const quoteSelect = `SELECT id, reference, status, customer_name, company, email, phone,
                            event_type, to_char(event_date, 'YYYY-MM-DD') AS event_date,
                            location, guest_count, budget, services, message, consent,
                            admin_note, created_at, updated_at
                     FROM quote_requests`

async function loadFiles(quoteIds: number[]): Promise<Map<number, QuoteFile[]>> {
  const map = new Map<number, QuoteFile[]>()
  if (quoteIds.length === 0) return map

  const rows = await query<QuoteFile>(
    `SELECT id, quote_request_id, storage_path, original_filename, mime_type, byte_size, created_at
     FROM quote_request_files
     WHERE quote_request_id = ANY($1::bigint[])
     ORDER BY quote_request_id, id`,
    [quoteIds],
  )

  for (const file of rows) {
    const list = map.get(file.quoteRequestId) ?? []
    list.push(file)
    map.set(file.quoteRequestId, list)
  }
  return map
}

function toQuote(row: QuoteRow, files: QuoteFile[]): QuoteRequest {
  return {
    id: row.id,
    reference: row.reference,
    status: row.status,
    customerName: row.customerName,
    company: row.company,
    email: row.email,
    phone: row.phone,
    eventType: row.eventType,
    eventDate: row.eventDate,
    location: row.location,
    guestCount: row.guestCount,
    budget: row.budget,
    services: row.services ?? [],
    message: row.message,
    consent: row.consent,
    adminNote: row.adminNote,
    files,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }
}

export async function createQuote(input: QuoteCreateInput, files: QuoteUpload[]): Promise<QuoteRequest> {
  return withTransaction(async (client) => {
    const sequence = await queryOneWithClient<{ value: string; day: string }>(
      client,
      `SELECT nextval('quote_reference_seq') AS value, to_char(now(), 'YYYYMMDD') AS day`,
    )
    if (!sequence) throw new Error('Impossible de générer la référence du devis')
    const reference = `DEV-${sequence.day}-${String(sequence.value).padStart(5, '0')}`

    const quote = await queryOneWithClient<QuoteRow>(
      client,
      `INSERT INTO quote_requests (
        reference, customer_name, company, email, phone,
        event_type, event_date, location, guest_count, budget,
        services, message, consent
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
      RETURNING id, reference, status, customer_name, company, email, phone,
                event_type, to_char(event_date, 'YYYY-MM-DD') AS event_date,
                location, guest_count, budget, services, message, consent,
                admin_note, created_at, updated_at`,
      [
        reference,
        input.customerName,
        input.company ?? null,
        input.email,
        input.phone,
        input.eventType ?? null,
        input.eventDate ?? null,
        input.location ?? null,
        input.guestCount ?? null,
        input.budget ?? null,
        input.services,
        input.message,
        input.consent,
      ],
    )
    if (!quote) throw new Error('Création du devis impossible')

    const insertedFiles: QuoteFile[] = []
    for (const file of files) {
      const inserted = await queryOneWithClient<QuoteFile>(
        client,
        `INSERT INTO quote_request_files (
          quote_request_id, storage_path, original_filename, mime_type, byte_size
        ) VALUES ($1, $2, $3, $4, $5)
        RETURNING id, quote_request_id, storage_path, original_filename, mime_type, byte_size, created_at`,
        [quote.id, file.storagePath, file.originalFilename, file.mimeType, file.byteSize],
      )
      if (inserted) insertedFiles.push(inserted)
    }

    return toQuote(quote, insertedFiles)
  })
}

export async function listQuotes(filters: QuoteListQuery): Promise<QuoteRequest[]> {
  const conditions: string[] = []
  const params: unknown[] = []

  if (filters.status) {
    params.push(filters.status)
    conditions.push(`status = $${params.length}`)
  }
  if (filters.search) {
    params.push(`%${filters.search}%`)
    const param = `$${params.length}`
    conditions.push(`(
      reference ILIKE ${param}
      OR customer_name ILIKE ${param}
      OR email::text ILIKE ${param}
      OR phone ILIKE ${param}
      OR COALESCE(company, '') ILIKE ${param}
    )`)
  }

  params.push(filters.limit, filters.offset)
  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''
  const rows = await query<QuoteRow>(
    `${quoteSelect} ${where}
     ORDER BY created_at DESC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params,
  )
  const files = await loadFiles(rows.map((row) => row.id))
  return rows.map((row) => toQuote(row, files.get(row.id) ?? []))
}

export async function getQuoteById(id: number): Promise<QuoteRequest> {
  const row = await queryOne<QuoteRow>(`${quoteSelect} WHERE id = $1`, [id])
  if (!row) throw new NotFoundError('Demande de devis')
  const files = await loadFiles([id])
  return toQuote(row, files.get(id) ?? [])
}

export async function updateQuote(id: number, input: QuoteUpdateInput): Promise<QuoteRequest> {
  const updates: string[] = []
  const values: unknown[] = []
  if (input.status !== undefined) {
    values.push(input.status)
    updates.push(`status = $${values.length}`)
  }
  if (input.adminNote !== undefined) {
    values.push(input.adminNote)
    updates.push(`admin_note = $${values.length}`)
  }
  if (updates.length === 0) {
    return getQuoteById(id)
  }

  values.push(id)
  const row = await queryOne<QuoteRow>(
    `UPDATE quote_requests SET ${updates.join(', ')}
     WHERE id = $${values.length}
     RETURNING id, reference, status, customer_name, company, email, phone,
               event_type, to_char(event_date, 'YYYY-MM-DD') AS event_date,
               location, guest_count, budget, services, message, consent,
               admin_note, created_at, updated_at`,
    values,
  )
  if (!row) throw new NotFoundError('Demande de devis')
  const files = await loadFiles([id])
  return toQuote(row, files.get(id) ?? [])
}

export async function archiveQuote(id: number): Promise<void> {
  const row = await queryOne<{ id: number }>(
    `UPDATE quote_requests SET status = 'archived' WHERE id = $1 RETURNING id`,
    [id],
  )
  if (!row) throw new NotFoundError('Demande de devis')
}


