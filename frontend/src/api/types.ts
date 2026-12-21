// types de l'API i.fleur partagés par le storefront et l'admin.
export type ApiOrderStatus = 'pending' | 'confirmed' | 'preparing' | 'delivered' | 'cancelled'
export type ApiPaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded'
export type ApiDeliveryMethod = 'delivery' | 'pickup'
export type ApiGalleryPlacement = 'hero' | 'home_preview' | 'gallery' | 'about'
export type ApiQuoteStatus = 'new' | 'read' | 'quoted' | 'won' | 'lost' | 'archived'

export type ApiCategory = {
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

export type ApiVariant = {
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

export type ApiProductImage = {
  mediaId: number
  url: string
  altFr: string | null
  altEn: string | null
  captionFr: string | null
  captionEn: string | null
  isPrimary: boolean
  sortOrder: number
}

export type ApiProductChoiceValues = {
  colors: string[]
  shapes: string[]
}

export type ApiProduct = {
  id: number
  slug: string
  nameFr: string
  nameEn: string | null
  descriptionFr: string | null
  descriptionEn: string | null
  isActive: boolean
  isFeatured: boolean
  sortOrder: number
  category: ApiCategory
  variants: ApiVariant[]
  images: ApiProductImage[]
  // options effectives (surcharges produit ou héritage global).
  choices?: ApiProductChoiceValues
  createdAt: string
  updatedAt: string
}

export type ApiMedia = {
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

export type ApiGalleryImage = {
  id: number
  placement: ApiGalleryPlacement
  sortOrder: number
  isPublished: boolean
  media: ApiMedia
  createdAt: string
  updatedAt: string
}

export type ApiGallery = Record<ApiGalleryPlacement, ApiGalleryImage[]>

export type ApiFaq = {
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

export type ApiContactOption = {
  id: number
  labelFr: string
  labelEn: string | null
  sortOrder: number
  isActive: boolean
  priceAriary: number
  createdAt: string
  updatedAt: string
}

// NOUVEAU : montant sélectionnable d'une prestation de contact.
export type ApiContactPriceOption = {
  id: number
  serviceId: number
  priceAriary: number
  sortOrder: number
  isActive: boolean
  createdAt: string
  updatedAt: string
}

// NOUVEAU : prestation de contact enrichie de ses montants multiples.
export type ApiContactService = ApiContactOption & {
  priceOptions: ApiContactPriceOption[]
}

export type ApiContactOptions = {
  eventTypes: ApiContactOption[]
  services: ApiContactService[]
}

// option de personnalisation "Couleur" ou "Forme" renvoyée par /api/bootstrap.
export type ApiProductChoiceKind = 'color' | 'shape'

export type ApiProductChoiceOption = {
  id: number
  kind: ApiProductChoiceKind
  labelFr: string
  labelEn: string | null
  sortOrder: number
  isActive: boolean
  createdAt: string
  updatedAt: string
}

// option effective d'un produit (id null = héritée des globales).
export type ApiProductChoiceConfigEntry = {
  id: number | null
  labelFr: string
  labelEn: string | null
  sortOrder: number
  isActive: boolean
}

// état Couleur/Forme d'un produit pour l'écran d'administration.
export type ApiProductChoiceConfig = {
  colors: ApiProductChoiceConfigEntry[]
  shapes: ApiProductChoiceConfigEntry[]
  inherited: { colors: boolean; shapes: boolean }
}

export type ApiContentPage = {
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

export type ApiDeliveryNeighborhood = {
  id: number
  zoneId: number
  name: string
  isActive: boolean
  sortOrder: number
  createdAt: string
  updatedAt: string
}

export type ApiDeliveryZone = {
  id: number
  slug: string
  nameFr: string
  nameEn: string | null
  feeAriary: number | null
  isActive: boolean
  sortOrder: number
  neighborhoods: ApiDeliveryNeighborhood[]
  createdAt: string
  updatedAt: string
}

export type ApiSettings = {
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

export type ApiBootstrap = {
  settings: ApiSettings
  categories: ApiCategory[]
  products: ApiProduct[]
  gallery: ApiGallery
  faqs: ApiFaq[]
  contact: ApiContactOptions
  delivery: ApiDeliveryZone[]
  seasonal: ApiProduct[]
  // listes "Couleur" / "Forme" des cartes produit.
  productChoices: {
    colors: ApiProductChoiceOption[]
    shapes: ApiProductChoiceOption[]
  }
}

export type ApiAdmin = {
  id: number
  email: string
  displayName: string
  isActive: boolean
  lastLoginAt: string | null
  createdAt: string
  updatedAt: string
}

export type ApiAuthResponse = {
  accessToken: string
  refreshToken: string
  refreshExpiresAt: string
  admin: ApiAdmin
}

export type ApiOrderItem = {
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
  // choix "Couleur" / "Forme" saisis sur la carte produit.
  colorChoice?: string | null
  shapeChoice?: string | null
  // message carte personnalisé (bouquets uniquement, max 300 chars).
  cardMessage?: string | null
}

export type ApiOrderStatusEvent = {
  id: number
  orderId: number
  status: ApiOrderStatus
  note: string | null
  adminUserId: number | null
  createdAt: string
}

export type ApiOrder = {
  id: number
  orderNumber: string
  status: ApiOrderStatus
  paymentStatus: ApiPaymentStatus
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
  deliveryMethod: ApiDeliveryMethod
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
  items: ApiOrderItem[]
  statusEvents?: ApiOrderStatusEvent[]
  createdAt: string
  updatedAt: string
}

// NOUVEAU : résumé public d'une commande en cours (suivi par e-mail).
export type ApiCustomerOrderItem = {
  productName: string
  variantLabel: string
  quantity: number
  unitPriceAriary: number
  lineTotalAriary: number
  colorChoice: string | null
  shapeChoice: string | null
  cardMessage: string | null
}

export type ApiCustomerOrder = {
  orderNumber: string
  status: ApiOrderStatus
  paymentStatus: ApiPaymentStatus
  paymentMethod: string | null
  deliveryMethod: ApiDeliveryMethod
  deliveryZoneName: string | null
  totalAriary: number
  createdAt: string
  items: ApiCustomerOrderItem[]
}

export type ApiQuoteFile = {
  id: number
  quoteRequestId: number
  storagePath: string
  originalFilename: string | null
  mimeType: string
  byteSize: number | null
  createdAt: string
}

// NOUVEAU : historique des statuts/notes d'un devis.
export type ApiQuoteStatusEvent = {
  id: number
  quoteRequestId: number
  status: ApiQuoteStatus
  note: string | null
  adminUserId: number | null
  createdAt: string
}

export type ApiQuote = {
  id: number
  reference: string
  status: ApiQuoteStatus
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
  files: ApiQuoteFile[]
  statusEvents?: ApiQuoteStatusEvent[]
  createdAt: string
  updatedAt: string
}

// NOUVEAU : réponse paginée des devis admin.
export type ApiQuoteListResponse = {
  items: ApiQuote[]
  total: number
  limit: number
  offset: number
}
