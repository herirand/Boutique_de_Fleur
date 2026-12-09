// validation des demandes de devis et de leur suivi admin.
import { z } from 'zod'

const emptyToUndefined = (value: unknown) => {
  if (typeof value === 'string' && value.trim() === '') return undefined
  return value
}

const optionalText = (max: number) =>
  z.preprocess(emptyToUndefined, z.string().trim().max(max).optional())

const optionalDate = z.preprocess(
  emptyToUndefined,
  z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date attendue au format YYYY-MM-DD')
    .refine((value) => !Number.isNaN(new Date(`${value}T00:00:00`).getTime()), 'Date invalide')
    .optional(),
)

const optionalCount = z.preprocess(
  emptyToUndefined,
  z.coerce.number().int().min(0).max(100_000).optional(),
)

const booleanField = z.preprocess(
  (value) => value === true || value === 'true' || value === 'on' || value === '1',
  z.boolean(),
)

export const quoteStatuses = ['new', 'read', 'quoted', 'won', 'lost', 'archived'] as const

export const quoteCreateSchema = z.object({
  customerName: z.string().trim().min(1).max(200),
  company: optionalText(200),
  email: z.string().trim().email().max(255),
  phone: z.string().trim().min(6).max(30),
  eventType: optionalText(200),
  eventDate: optionalDate,
  location: optionalText(300),
  guestCount: optionalCount,
  budget: optionalText(100),
  // MODIFIÉ : les lignes de prestation détaillent montant + quantité.
  services: z.array(z.string().trim().min(1).max(500)).max(100).default([]),
  message: z.string().trim().min(1).max(10_000),
  consent: booleanField.refine((value) => value, 'Le consentement est obligatoire'),
})

export const quoteUpdateSchema = z.object({
  status: z.enum(quoteStatuses).optional(),
  adminNote: z.string().trim().max(10_000).nullable().optional(),
})

export const quoteListQuerySchema = z.object({
  status: z.enum(quoteStatuses).optional(),
  search: z.string().trim().max(255).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  offset: z.coerce.number().int().min(0).default(0),
})

export type QuoteCreateInput = z.infer<typeof quoteCreateSchema>
export type QuoteUpdateInput = z.infer<typeof quoteUpdateSchema>
export type QuoteListQuery = z.infer<typeof quoteListQuerySchema>
