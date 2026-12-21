// validation Zod des commandes et de leur suivi admin.
import { z } from 'zod'

const personSchema = z.object({
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().min(1).max(100),
})

const customerSchema = personSchema.extend({
  email: z.string().trim().email().max(255),
  phone: z.string().trim().min(6).max(30),
})

const recipientSchema = personSchema.extend({
  phone: z.string().trim().min(6).max(30),
})

const deliverySchema = z
  .object({
    method: z.enum(['delivery', 'pickup']),
    zoneId: z.coerce.number().int().positive().optional(),
    neighborhoodId: z.coerce.number().int().positive().optional(),
    address: z.string().trim().max(500).optional(),
    postalCode: z.string().trim().max(20).optional(),
    city: z.string().trim().max(100).optional(),
    note: z.string().trim().max(1000).optional(),
  })
  .superRefine((delivery, ctx) => {
    if (delivery.method === 'delivery') {
      if (!delivery.zoneId) {
        ctx.addIssue({ code: 'custom', path: ['zoneId'], message: 'La zone est obligatoire pour une livraison.' })
      }
      if (!delivery.address) {
        ctx.addIssue({ code: 'custom', path: ['address'], message: 'L’adresse est obligatoire pour une livraison.' })
      }
    }
  })

export const orderCreateSchema = z.object({
  customer: customerSchema,
  recipient: recipientSchema,
  delivery: deliverySchema,
  items: z
    .array(
      z.object({
        variantId: z.coerce.number().int().positive(),
        quantity: z.coerce.number().int().min(1).max(20),
        colorChoice: z.string().trim().max(200).optional(),
        shapeChoice: z.string().trim().max(200).optional(),
        cardMessage: z.string().trim().max(300).optional(),
      }),
    )
    .min(1)
    .max(50),
  paymentMethod: z.string().trim().max(50).optional(),
})

// consultation d'une commande par numéro et email.
export const orderLookupSchema = z.object({
  orderNumber: z.string().trim().min(1).max(50),
  email: z.string().trim().email().max(255),
})

// NOUVEAU : suivi par e-mail seul, référence facultative.
export const orderEmailLookupSchema = z.object({
  email: z.string().trim().email().max(255),
  orderNumber: z.string().trim().min(1).max(50).optional(),
})

export const orderStatusUpdateSchema = z.object({
  status: z.enum(['pending', 'confirmed', 'preparing', 'delivered', 'cancelled']),
  note: z.string().trim().max(1000).optional(),
})

export const orderPaymentUpdateSchema = z.object({
  paymentStatus: z.enum(['pending', 'paid', 'failed', 'refunded']),
  paymentMethod: z.string().trim().max(50).optional(),
  paymentReference: z.string().trim().max(255).optional(),
})

export const orderListQuerySchema = z.object({
  status: z.enum(['pending', 'confirmed', 'preparing', 'delivered', 'cancelled']).optional(),
  paymentStatus: z.enum(['pending', 'paid', 'failed', 'refunded']).optional(),
  search: z.string().trim().max(255).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  offset: z.coerce.number().int().min(0).default(0),
})

export type OrderCreateInput = z.infer<typeof orderCreateSchema>
export type OrderLookupInput = z.infer<typeof orderLookupSchema>
export type OrderEmailLookupInput = z.infer<typeof orderEmailLookupSchema>
export type OrderStatusUpdateInput = z.infer<typeof orderStatusUpdateSchema>
export type OrderPaymentUpdateInput = z.infer<typeof orderPaymentUpdateSchema>
export type OrderListQuery = z.infer<typeof orderListQuerySchema>
