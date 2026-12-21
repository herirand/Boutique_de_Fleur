// schémas Zod du catalogue, du contenu et des réglages.
import { z } from 'zod'

export const idParamSchema = z.object({
  id: z.coerce.number().int().positive(),
})

export const slugParamSchema = z.object({
  slug: z.string().trim().min(1).max(120),
})

export const slugSchema = z
  .string()
  .trim()
  .min(1)
  .max(120)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Utilise uniquement des minuscules, chiffres et tirets.')

const longText = z.string().trim().max(20_000)
const optionalText = z.string().trim().max(20_000).nullable().optional()
const optionalBoolean = z.boolean().optional()
const optionalOrder = z.coerce.number().int().min(-10_000).max(10_000).optional()

export const categoryCreateSchema = z.object({
  slug: slugSchema,
  labelFr: z.string().trim().min(1).max(200),
  labelEn: optionalText,
  descriptionFr: optionalText,
  descriptionEn: optionalText,
  sortOrder: optionalOrder,
  isActive: optionalBoolean,
})

export const categoryUpdateSchema = categoryCreateSchema.partial()

export const variantInputSchema = z.object({
  code: z.string().trim().min(1).max(50),
  labelFr: z.string().trim().min(1).max(200),
  labelEn: optionalText,
  priceAriary: z.coerce.number().int().min(0).max(2_000_000_000),
  stockQuantity: z.coerce.number().int().min(0).nullable().optional(),
  isActive: optionalBoolean,
  sortOrder: optionalOrder,
})

export const productImageInputSchema = z.object({
  mediaId: z.coerce.number().int().positive(),
  isPrimary: optionalBoolean,
  sortOrder: optionalOrder,
})

export const productCreateSchema = z.object({
  categoryId: z.coerce.number().int().positive(),
  slug: slugSchema,
  nameFr: z.string().trim().min(1).max(200),
  nameEn: optionalText,
  descriptionFr: optionalText,
  descriptionEn: optionalText,
  isActive: optionalBoolean,
  isFeatured: optionalBoolean,
  sortOrder: optionalOrder,
  variants: z.array(variantInputSchema).min(1),
  images: z.array(productImageInputSchema).max(30).optional(),
})

export const productUpdateSchema = productCreateSchema
  .omit({ variants: true, images: true })
  .partial()

export const variantUpdateSchema = variantInputSchema.partial()

export const productImageUpdateSchema = z.object({
  isPrimary: optionalBoolean,
  sortOrder: optionalOrder,
})

// validation des options Couleur/Forme propres à un produit.
export const productChoiceKindParamSchema = z.object({
  id: z.coerce.number().int().positive(),
  kind: z.enum(['color', 'shape']),
})

export const productChoiceInputSchema = z.object({
  labelFr: z.string().trim().min(1).max(200),
  labelEn: z.string().trim().max(200).nullable().optional(),
  sortOrder: optionalOrder,
  isActive: optionalBoolean,
})

export const productChoiceReplaceSchema = z
  .object({
    options: z.array(productChoiceInputSchema).max(50),
  })
  .refine(
    (value) => {
      const labels = value.options.map((option) => option.labelFr.toLowerCase())
      return new Set(labels).size === labels.length
    },
    { message: 'Un libellé est présent en double.', path: ['options'] },
  )

export const galleryCreateSchema = z.object({
  mediaId: z.coerce.number().int().positive(),
  placement: z.enum(['hero', 'home_preview', 'gallery', 'about']),
  sortOrder: optionalOrder,
  isPublished: optionalBoolean,
})

export const galleryUpdateSchema = z.object({
  placement: z.enum(['hero', 'home_preview', 'gallery', 'about']).optional(),
  sortOrder: optionalOrder,
  isPublished: optionalBoolean,
})

export const mediaUpdateSchema = z.object({
  altFr: optionalText,
  altEn: optionalText,
  captionFr: optionalText,
  captionEn: optionalText,
})

export const settingsUpdateSchema = z.object({
  shopName: z.string().trim().min(1).max(200).optional(),
  address: z.string().trim().min(1).max(500).optional(),
  hoursFr: optionalText,
  hoursEn: optionalText,
  instagram: optionalText,
  facebook: optionalText,
  whatsappNumber: optionalText,
  email: optionalText,
  // NOUVEAU : coordonnées MVola configurées depuis l'admin.
  mvolaNumber: z.string().trim().max(50).nullable().optional(),
  mvolaName: z.string().trim().max(200).nullable().optional(),
  currency: z.string().trim().length(3).optional(),
  vasePriceAriary: z.coerce.number().int().min(0).optional(),
  surMesureMinAriary: z.coerce.number().int().min(0).optional(),
  pickupFree: optionalBoolean,
  defaultLocale: z.enum(['fr', 'en']).optional(),
})

export const faqCreateSchema = z.object({
  questionFr: z.string().trim().min(1).max(1000),
  questionEn: optionalText,
  answerFr: longText.min(1),
  answerEn: optionalText,
  sortOrder: optionalOrder,
  isPublished: optionalBoolean,
})

export const faqUpdateSchema = faqCreateSchema.partial()

export const contactOptionCreateSchema = z.object({
  labelFr: z.string().trim().min(1).max(200),
  labelEn: optionalText,
  sortOrder: optionalOrder,
  isActive: optionalBoolean,
  priceAriary: z.coerce.number().int().min(0).optional(),
})

export const contactOptionUpdateSchema = contactOptionCreateSchema.partial()

// NOUVEAU : validation des montants multiples d'une prestation de contact.
export const contactPriceOptionCreateSchema = z.object({
  priceAriary: z.coerce.number().int().min(0).max(2_000_000_000),
  sortOrder: optionalOrder,
  isActive: optionalBoolean,
})

export const contactPriceOptionUpdateSchema = contactPriceOptionCreateSchema.partial()

export const serviceIdParamSchema = z.object({
  serviceId: z.coerce.number().int().positive(),
})

export const servicePriceOptionParamSchema = z.object({
  serviceId: z.coerce.number().int().positive(),
  id: z.coerce.number().int().positive(),
})

export const contentPageCreateSchema = z.object({
  slug: slugSchema,
  titleFr: z.string().trim().min(1).max(300),
  titleEn: optionalText,
  bodyFr: longText.min(1),
  bodyEn: optionalText,
  isPublished: optionalBoolean,
})

export const contentPageUpdateSchema = contentPageCreateSchema.partial()

export const deliveryZoneCreateSchema = z.object({
  slug: slugSchema,
  nameFr: z.string().trim().min(1).max(200),
  nameEn: optionalText,
  feeAriary: z.coerce.number().int().min(0).nullable().optional(),
  isActive: optionalBoolean,
  sortOrder: optionalOrder,
})

export const deliveryZoneUpdateSchema = deliveryZoneCreateSchema.partial()

export const neighborhoodCreateSchema = z.object({
  zoneId: z.coerce.number().int().positive(),
  name: z.string().trim().min(1).max(200),
  isActive: optionalBoolean,
  sortOrder: optionalOrder,
})

export const neighborhoodUpdateSchema = neighborhoodCreateSchema.omit({ zoneId: true }).partial()

export const seasonParamSchema = z.object({
  season: z.enum(['printemps', 'ete', 'automne', 'hiver']),
})

export const seasonalReplaceSchema = z.object({
  productIds: z.array(z.coerce.number().int().positive()).max(100),
})

export const adminUserCreateSchema = z.object({
  email: z.string().trim().email().max(255),
  password: z.string().min(12).max(200),
  displayName: z.string().trim().min(1).max(200),
})

export const adminUserUpdateSchema = z.object({
  displayName: z.string().trim().min(1).max(200).optional(),
  password: z.string().min(12).max(200).optional(),
  isActive: z.boolean().optional(),
})
