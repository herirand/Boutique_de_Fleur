// création et suivi des demandes de devis.
import { query, queryOne, queryOneWithClient, withTransaction } from '../db/query.js'
import { NotFoundError } from '../lib/app.error.js'
import type { QuoteFile, QuoteListResult, QuoteRequest, QuoteStatus, QuoteStatusEvent } from '../types/domain.js'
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

// NOUVEAU : historique des statuts.
async function loadEvents(quoteIds: number[]): Promise<Map<number, QuoteStatusEvent[]>> {
  const map = new Map<number, QuoteStatusEvent[]>()
  if (quoteIds.length === 0) return map
  const rows = await query<QuoteStatusEvent>(
    `SELECT id, quote_request_id, status, note, admin_user_id, created_at
     FROM quote_status_events
     WHERE quote_request_id = ANY($1::bigint[])
     ORDER BY quote_request_id, created_at DESC, id DESC`,
    [quoteIds],
  )
  for (const event of rows) {
    const list = map.get(event.quoteRequestId) ?? []
    list.push(event)
    map.set(event.quoteRequestId, list)
  }
  return map
}

function toQuote(row: QuoteRow, files: QuoteFile[], events: QuoteStatusEvent[] = []): QuoteRequest {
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
    statusEvents: events,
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
        input.eventType,
        input.eventDate,
        input.location,
        input.guestCount,
        input.budget,
        input.services,
        input.message,
        input.consent,
      ],
    )
    if (!quote) throw new Error('Création du devis impossible')

    await queryOneWithClient(
      client,
      `INSERT INTO quote_status_events (quote_request_id, status, note, admin_user_id)
       VALUES ($1, $2, $3, NULL)`,
      [quote.id, quote.status, null],
    )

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

    return toQuote(quote, insertedFiles, [{
      id: 0,
      quoteRequestId: quote.id,
      status: quote.status,
      note: null,
      adminUserId: null,
      createdAt: quote.createdAt,
    }])
  })
}

function buildQuoteWhere(filters: QuoteListQuery): { where: string; params: unknown[] } {
  const conditions: string[] = []
  const params: unknown[] = []
  if (filters.status) {
    params.push(filters.status)
    conditions.push(`status = $${params.length}`)
  } else if (filters.excludeArchived) {
    conditions.push(`status <> 'archived'`)
  }
  if (filters.search) {
    params.push(`%${filters.search}%`)
    const p = `$${params.length}`
    conditions.push(`(
      reference ILIKE ${p}
      OR customer_name ILIKE ${p}
      OR email::text ILIKE ${p}
      OR phone ILIKE ${p}
      OR COALESCE(company, '') ILIKE ${p}
      OR COALESCE(event_type, '') ILIKE ${p}
      OR COALESCE(location, '') ILIKE ${p}
      OR COALESCE(budget, '') ILIKE ${p}
      OR message ILIKE ${p}
      OR EXISTS (SELECT 1 FROM unnest(services) s WHERE s ILIKE ${p})
    )`)
  }
  return { where: conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '', params }
}

export async function listQuotes(filters: QuoteListQuery): Promise<QuoteListResult> {
  const { where, params } = buildQuoteWhere(filters)
  const countRow = await queryOne<{ total: string }>(
    `SELECT COUNT(*)::text AS total FROM quote_requests ${where}`,
    params,
  )
  const total = Number(countRow?.total ?? 0)

  const pageParams = [...params, filters.limit, filters.offset]
  const rows = await query<QuoteRow>(
    `${quoteSelect} ${where}
     ORDER BY created_at DESC
     LIMIT $${pageParams.length - 1} OFFSET $${pageParams.length}`,
    pageParams,
  )
  const files = await loadFiles(rows.map((row) => row.id))
  return {
    items: rows.map((row) => toQuote(row, files.get(row.id) ?? [])),
    total,
    limit: filters.limit,
    offset: filters.offset,
  }
}

export async function listAllQuotes(filters: QuoteListQuery): Promise<QuoteRequest[]> {
  const { where, params } = buildQuoteWhere(filters)
  const rows = await query<QuoteRow>(
    `${quoteSelect} ${where} ORDER BY created_at DESC`,
    params,
  )
  const files = await loadFiles(rows.map((row) => row.id))
  return rows.map((row) => toQuote(row, files.get(row.id) ?? []))
}

export async function getQuoteById(id: number): Promise<QuoteRequest> {
  const row = await queryOne<QuoteRow>(`${quoteSelect} WHERE id = $1`, [id])
  if (!row) throw new NotFoundError('Demande de devis')
  const files = await loadFiles([id])
  const events = await loadEvents([id])
  return toQuote(row, files.get(id) ?? [], events.get(id) ?? [])
}

export async function updateQuote(
  id: number,
  input: QuoteUpdateInput,
  adminUserId?: number,
): Promise<QuoteRequest> {
  return withTransaction(async (client) => {
    const current = await queryOneWithClient<QuoteRow>(client, `${quoteSelect} WHERE id = $1 FOR UPDATE`, [id])
    if (!current) throw new NotFoundError('Demande de devis')

    const nextStatus = input.status ?? current.status
    const nextNote = input.adminNote !== undefined ? input.adminNote : current.adminNote
    const statusChanged = nextStatus !== current.status
    const noteChanged = input.adminNote !== undefined && input.adminNote !== current.adminNote

    const row = await queryOneWithClient<QuoteRow>(
      client,
      `UPDATE quote_requests SET status = $1, admin_note = $2
       WHERE id = $3
       RETURNING id, reference, status, customer_name, company, email, phone,
                 event_type, to_char(event_date, 'YYYY-MM-DD') AS event_date,
                 location, guest_count, budget, services, message, consent,
                 admin_note, created_at, updated_at`,
      [nextStatus, nextNote, id],
    )
    if (!row) throw new NotFoundError('Demande de devis')

    if (statusChanged || noteChanged) {
      await queryOneWithClient(
        client,
        `INSERT INTO quote_status_events (quote_request_id, status, note, admin_user_id)
         VALUES ($1, $2, $3, $4)`,
        [id, nextStatus, noteChanged ? nextNote : null, adminUserId ?? null],
      )
    }

    const files = await loadFiles([id])
    const events = await loadEvents([id])
    return toQuote(row, files.get(id) ?? [], events.get(id) ?? [])
  })
}

export async function archiveQuote(id: number, adminUserId?: number): Promise<void> {
  await withTransaction(async (client) => {
    const row = await queryOneWithClient<{ id: number; status: QuoteStatus }>(
      client,
      `UPDATE quote_requests SET status = 'archived' WHERE id = $1 RETURNING id, status`,
      [id],
    )
    if (!row) throw new NotFoundError('Demande de devis')
    await queryOneWithClient(
      client,
      `INSERT INTO quote_status_events (quote_request_id, status, note, admin_user_id)
       VALUES ($1, 'archived', $2, $3)`,
      [id, 'Demande archivée', adminUserId ?? null],
    )
  })
}
