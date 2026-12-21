// types métier partagés par les services et routes.
export type Season = 'printemps' | 'ete' | 'automne' | 'hiver'
export type OrderStatus = 'pending' | 'confirmed' | 'preparing' | 'delivered' | 'cancelled'
export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded'
export type DeliveryMethod = 'delivery' | 'pickup'
export type GalleryPlacement = 'hero' | 'home_preview' | 'gallery' | 'about'

export interface AdminUser {
  id: number
  email: string
  displayName: string
  isActive: boolean
  lastLoginAt: string | null
  createdAt: string
  updatedAt: string
}

export interface AdminUserWithPassword extends AdminUser {
  passwordHash: string
}

export interface Category {
  id: number
  slug: string
  labelFr: string
  labelEn: string | null
  descriptionFr: string | null
  descriptionEn: string | null
  sortOrder: number
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface ProductVariant {
  id: number
  productId: number
  code: string
  labelFr: string
  labelEn: string | null
  priceAriary: number
  stockQuantity: number | null
  isActive: boolean
  sortOrder: number
  createdAt: string
  updatedAt: string
}

export interface Media {
  id: number
  storagePath: string
  originalFilename: string | null
  mimeType: string
  width: number | null
  height: number | null
  byteSize: number | null
  altFr: string | null
  altEn: string | null
  captionFr: string | null
  captionEn: string | null
  createdBy: number | null
  createdAt: string
  updatedAt: string
}

export interface ProductImage {
  mediaId: number
  url: string
  altFr: string | null
  altEn: string | null
  captionFr: string | null
  captionEn: string | null
  isPrimary: boolean
  sortOrder: number
}

export interface Product {
  id: number
  slug: string
  nameFr: string
  nameEn: string | null
  descriptionFr: string | null
  descriptionEn: string | null
  isActive: boolean
  isFeatured: boolean
  sortOrder: number
  category: Category
  variants: ProductVariant[]
  images: ProductImage[]
  // options effectives (surcharges produit ou héritage global).
  choices: ProductChoiceValues
  createdAt: string
  updatedAt: string
}

export interface SiteSettings {
  id: number
  shopName: string
  address: string
  hoursFr: string | null
  hoursEn: string | null
  instagram: string | null
  facebook: string | null
  whatsappNumber: string | null
  email: string | null
  // NOUVEAU : coordonnées MVola affichées au checkout et sur la confirmation.
  mvolaNumber: string | null
  mvolaName: string | null
  currency: string
  vasePriceAriary: number
  surMesureMinAriary: number
  pickupFree: boolean
  defaultLocale: string
  createdAt: string
  updatedAt: string
}

export interface Faq {
  id: number
  questionFr: string
  questionEn: string | null
  answerFr: string
  answerEn: string | null
  sortOrder: number
  isPublished: boolean
  createdAt: string
  updatedAt: string
}

export interface ContactOption {
  id: number
  labelFr: string
  labelEn: string | null
  sortOrder: number
  isActive: boolean
  createdAt: string
  updatedAt: string
}

// NOUVEAU : montant proposé au choix pour une prestation de contact.
export interface ContactPriceOption {
  id: number
  serviceId: number
  priceAriary: number
  sortOrder: number
  isActive: boolean
  createdAt: string
  updatedAt: string
}

// NOUVEAU : prestation avec ses montants multiples (livrée au storefront).
export interface ContactService extends ContactOption {
  priceAriary: number
  priceOptions: ContactPriceOption[]
}

export interface ContentPage {
  id: number
  slug: string
  titleFr: string
  titleEn: string | null
  bodyFr: string
  bodyEn: string | null
  isPublished: boolean
  createdAt: string
  updatedAt: string
}

export interface DeliveryNeighborhood {
  id: number
  zoneId: number
  name: string
  isActive: boolean
  sortOrder: number
  createdAt: string
  updatedAt: string
}

export interface DeliveryZone {
  id: number
  slug: string
  nameFr: string
  nameEn: string | null
  feeAriary: number | null
  isActive: boolean
  sortOrder: number
  neighborhoods: DeliveryNeighborhood[]
  createdAt: string
  updatedAt: string
}

export interface GalleryImage {
  id: number
  placement: GalleryPlacement
  sortOrder: number
  isPublished: boolean
  media: Media
  createdAt: string
  updatedAt: string
}

// option de personnalisation "Couleur" ou "Forme" d'une carte produit.
export type ProductChoiceKind = 'color' | 'shape'

export interface ProductChoiceOption {
  id: number
  kind: ProductChoiceKind
  labelFr: string
  labelEn: string | null
  sortOrder: number
  isActive: boolean
  createdAt: string
  updatedAt: string
}

// options effectives exposées sur un produit (labels actifs, ordonnés).
export interface ProductChoiceValues {
  colors: string[]
  shapes: string[]
}

// ligne d'option propre à un produit (surcharge).
export interface ProductChoiceEntry {
  id: number
  productId: number
  kind: ProductChoiceKind
  labelFr: string
  labelEn: string | null
  sortOrder: number
  isActive: boolean
  createdAt: string
  updatedAt: string
}

// option effective renvoyée à l'admin (id null = issue des globales).
export interface ProductChoiceValue {
  id: number | null
  labelFr: string
  labelEn: string | null
  sortOrder: number
  isActive: boolean
}

// état des options d'un produit pour l'écran d'administration.
export interface ProductChoiceConfig {
  colors: ProductChoiceValue[]
  shapes: ProductChoiceValue[]
  inherited: { colors: boolean; shapes: boolean }
}

// entrée normalisée pour remplacer les options d'un produit.
export interface ProductChoiceWriteInput {
  labelFr: string
  labelEn: string | null
  sortOrder: number
  isActive: boolean
}

export interface OrderItem {
  id: number
  orderId: number
  productId: number | null
  variantId: number | null
  productName: string
  variantLabel: string
  unitPriceAriary: number
  quantity: number
  lineTotalAriary: number
  imagePath: string | null
  colorChoice: string | null
  shapeChoice: string | null
  cardMessage: string | null
}

export interface Order {
  id: number
  orderNumber: string
  status: OrderStatus
  paymentStatus: PaymentStatus
  paymentMethod: string | null
  paymentReference: string | null
  paidAt: string | null
  customerFirstName: string
  customerLastName: string
  customerEmail: string
  customerPhone: string
  recipientFirstName: string
  recipientLastName: string
  recipientPhone: string
  deliveryMethod: DeliveryMethod
  deliveryZoneId: number | null
  deliveryNeighborhoodId: number | null
  deliveryZoneName: string | null
  deliveryNeighborhoodName: string | null
  deliveryAddress: string | null
  postalCode: string | null
  city: string | null
  note: string | null
  subtotalAriary: number
  deliveryFeeAriary: number | null
  totalAriary: number
  items: OrderItem[]
  statusEvents?: OrderStatusEvent[]
  createdAt: string
  updatedAt: string
}

// NOUVEAU : résumé public d'une commande en cours (sans adresse, téléphone ni e-mail).
export interface CustomerOrderItem {
  productName: string
  variantLabel: string
  quantity: number
  unitPriceAriary: number
  lineTotalAriary: number
  colorChoice: string | null
  shapeChoice: string | null
  cardMessage: string | null
}

export interface CustomerOrder {
  orderNumber: string
  status: OrderStatus
  paymentStatus: PaymentStatus
  paymentMethod: string | null
  deliveryMethod: DeliveryMethod
  deliveryZoneName: string | null
  totalAriary: number
  createdAt: string
  items: CustomerOrderItem[]
}

export interface OrderStatusEvent {
  id: number
  orderId: number
  status: OrderStatus
  note: string | null
  adminUserId: number | null
  createdAt: string
}

export type QuoteStatus = 'new' | 'read' | 'quoted' | 'won' | 'lost' | 'archived'

// NOUVEAU : événement d'historique devis.
export interface QuoteStatusEvent {
  id: number
  quoteRequestId: number
  status: QuoteStatus
  note: string | null
  adminUserId: number | null
  createdAt: string
}

export interface QuoteFile {
  id: number
  quoteRequestId: number
  storagePath: string
  originalFilename: string | null
  mimeType: string
  byteSize: number | null
  createdAt: string
}

export interface QuoteRequest {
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
  files: QuoteFile[]
  // NOUVEAU : historique.
  statusEvents?: QuoteStatusEvent[]
  createdAt: string
  updatedAt: string
}

// NOUVEAU : réponse paginée.
export interface QuoteListResult {
  items: QuoteRequest[]
  total: number
  limit: number
  offset: number
}
