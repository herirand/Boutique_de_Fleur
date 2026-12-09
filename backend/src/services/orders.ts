// création transactionnelle des commandes et suivi admin.
import type { PoolClient } from 'pg'
import { query, queryOne, queryOneWithClient, queryWithClient, withTransaction } from '../db/query.js'
import { BadRequestError, ConflictError, NotFoundError } from '../lib/app.error.js'
import { loadProductChoices } from './catalog.js'
import type { CustomerOrder, Order, OrderItem, OrderStatusEvent } from '../types/domain.js'
import type {
  OrderCreateInput,
  OrderEmailLookupInput,
  OrderListQuery,
  OrderPaymentUpdateInput,
  OrderStatusUpdateInput,
} from '../schemas/orders.js'

type Db = Pick<PoolClient, 'query'>

interface VariantForOrder {
  variantId: number
  productId: number
  priceAriary: number
  isActive: boolean
  productName: string
  productActive: boolean
  variantLabel: string
  imagePath: string | null
  categorySlug: string
}

interface OrderRow {
  id: number
  orderNumber: string
  status: Order['status']
  paymentStatus: Order['paymentStatus']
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
  deliveryMethod: Order['deliveryMethod']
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
  createdAt: string
  updatedAt: string
}

async function loadOrderItems(orderIds: number[], db?: Db): Promise<Map<number, OrderItem[]>> {
  const map = new Map<number, OrderItem[]>()
  if (orderIds.length === 0) return map

  // MODIFIÉ : les choix "Couleur" / "Forme" et le message de carte sont lus avec la ligne de commande.
  const text = `SELECT id, order_id, product_id, variant_id, product_name, variant_label,
                       unit_price_ariary, quantity, line_total_ariary, image_path,
                       color_choice, shape_choice, card_message
                FROM order_items
                WHERE order_id = ANY($1::bigint[])
                ORDER BY order_id, id`
  const rows = db
    ? await queryWithClient<OrderItem>(db, text, [orderIds])
    : await query<OrderItem>(text, [orderIds])

  for (const item of rows) {
    const list = map.get(item.orderId) ?? []
    list.push(item)
    map.set(item.orderId, list)
  }

  return map
}

async function loadStatusEvents(
  orderIds: number[],
  db?: Db,
): Promise<Map<number, OrderStatusEvent[]>> {
  const map = new Map<number, OrderStatusEvent[]>()
  if (orderIds.length === 0) return map

  const text = `SELECT id, order_id, status, note, admin_user_id, created_at
                FROM order_status_events
                WHERE order_id = ANY($1::bigint[])
                ORDER BY order_id, created_at`
  const rows = db
    ? await queryWithClient<OrderStatusEvent>(db, text, [orderIds])
    : await query<OrderStatusEvent>(text, [orderIds])

  for (const event of rows) {
    const list = map.get(event.orderId) ?? []
    list.push(event)
    map.set(event.orderId, list)
  }

  return map
}

function toOrder(row: OrderRow, items: OrderItem[], statusEvents?: OrderStatusEvent[]): Order {
  return {
    id: row.id,
    orderNumber: row.orderNumber,
    status: row.status,
    paymentStatus: row.paymentStatus,
    paymentMethod: row.paymentMethod,
    paymentReference: row.paymentReference,
    paidAt: row.paidAt,
    customerFirstName: row.customerFirstName,
    customerLastName: row.customerLastName,
    customerEmail: row.customerEmail,
    customerPhone: row.customerPhone,
    recipientFirstName: row.recipientFirstName,
    recipientLastName: row.recipientLastName,
    recipientPhone: row.recipientPhone,
    deliveryMethod: row.deliveryMethod,
    deliveryZoneId: row.deliveryZoneId,
    deliveryNeighborhoodId: row.deliveryNeighborhoodId,
    deliveryZoneName: row.deliveryZoneName,
    deliveryNeighborhoodName: row.deliveryNeighborhoodName,
    deliveryAddress: row.deliveryAddress,
    postalCode: row.postalCode,
    city: row.city,
    note: row.note,
    subtotalAriary: row.subtotalAriary,
    deliveryFeeAriary: row.deliveryFeeAriary,
    totalAriary: row.totalAriary,
    items,
    statusEvents,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }
}

async function fetchOrders(
  where: string,
  params: unknown[],
  options: { includeStatusEvents?: boolean; db?: Db } = {},
): Promise<Order[]> {
  const text = `SELECT * FROM orders ${where} ORDER BY created_at DESC`
  const rows = options.db
    ? await queryWithClient<OrderRow>(options.db, text, params)
    : await query<OrderRow>(text, params)

  const ids = rows.map((row) => row.id)
  const [items, events] = await Promise.all([
    loadOrderItems(ids, options.db),
    options.includeStatusEvents
      ? loadStatusEvents(ids, options.db)
      : Promise.resolve(new Map<number, OrderStatusEvent[]>()),
  ])

  return rows.map((row) => toOrder(row, items.get(row.id) ?? [], events.get(row.id)))
}

export async function getOrderById(id: number): Promise<Order> {
  const orders = await fetchOrders('WHERE id = $1', [id], { includeStatusEvents: true })
  if (!orders[0]) throw new NotFoundError('Commande')
  return orders[0]
}

export async function getOrderByNumber(orderNumber: string): Promise<Order> {
  const orders = await fetchOrders('WHERE order_number = $1', [orderNumber], { includeStatusEvents: true })
  if (!orders[0]) throw new NotFoundError('Commande')
  return orders[0]
}

// lookup public sécurisé par numéro de commande + email.
export async function getOrderForCustomer(orderNumber: string, email: string): Promise<Order> {
  const orders = await fetchOrders(
    'WHERE order_number = $1 AND lower(customer_email::text) = lower($2)',
    [orderNumber.trim(), email.trim()],
    { includeStatusEvents: true },
  )
  if (!orders[0]) throw new NotFoundError('Commande')
  return orders[0]
}

// NOUVEAU : commandes en cours d'un client par e-mail (référence optionnelle).
// Les commandes livrées ou annulées sont exclues et aucune donnée personnelle sensible n'est exposée.
export async function listCustomerOrders(
  input: OrderEmailLookupInput,
): Promise<CustomerOrder[]> {
  const conditions = [
    'lower(customer_email::text) = lower($1)',
    "status NOT IN ('delivered', 'cancelled')",
  ]
  const params: unknown[] = [input.email.trim()]

  if (input.orderNumber) {
    params.push(input.orderNumber.trim())
    conditions.push(`order_number = $${params.length}`)
  }

  const orders = await fetchOrders(`WHERE ${conditions.join(' AND ')}`, params)

  return orders.map((order) => ({
    orderNumber: order.orderNumber,
    status: order.status,
    paymentStatus: order.paymentStatus,
    paymentMethod: order.paymentMethod,
    deliveryMethod: order.deliveryMethod,
    deliveryZoneName: order.deliveryZoneName,
    totalAriary: order.totalAriary,
    createdAt: order.createdAt,
    items: order.items.map((item) => ({
      productName: item.productName,
      variantLabel: item.variantLabel,
      quantity: item.quantity,
      unitPriceAriary: item.unitPriceAriary,
      lineTotalAriary: item.lineTotalAriary,
      colorChoice: item.colorChoice,
      shapeChoice: item.shapeChoice,
      cardMessage: item.cardMessage,
    })),
  }))
}

export async function listOrders(filters: OrderListQuery): Promise<Order[]> {
  const conditions: string[] = []
  const params: unknown[] = []

  if (filters.status) {
    params.push(filters.status)
    conditions.push(`status = $${params.length}`)
  }
  if (filters.paymentStatus) {
    params.push(filters.paymentStatus)
    conditions.push(`payment_status = $${params.length}`)
  }
  if (filters.search) {
    params.push(`%${filters.search}%`)
    const param = `$${params.length}`
    conditions.push(`(
      order_number ILIKE ${param}
      OR customer_email::text ILIKE ${param}
      OR customer_phone ILIKE ${param}
      OR customer_first_name ILIKE ${param}
      OR customer_last_name ILIKE ${param}
    )`)
  }

  params.push(filters.limit, filters.offset)
  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''
  const text = `SELECT * FROM orders ${where}
                ORDER BY created_at DESC
                LIMIT $${params.length - 1} OFFSET $${params.length}`
  const rows = await query<OrderRow>(text, params)
  const ids = rows.map((row) => row.id)
  const items = await loadOrderItems(ids)
  return rows.map((row) => toOrder(row, items.get(row.id) ?? []))
}

export async function createOrder(input: OrderCreateInput): Promise<Order> {
  return withTransaction(async (client) => {
    const variantIds = [...new Set(input.items.map((item) => item.variantId))]
    const variantRows = await queryWithClient<VariantForOrder>(
      client,
      `SELECT v.id AS variant_id, v.product_id, v.price_ariary, v.is_active,
              v.label_fr AS variant_label,
              p.name_fr AS product_name, p.is_active AS product_active,
              c.slug AS category_slug,
              (
                SELECT m.storage_path
                FROM product_images pi
                JOIN media m ON m.id = pi.media_id
                WHERE pi.product_id = p.id
                ORDER BY pi.is_primary DESC, pi.sort_order
                LIMIT 1
              ) AS image_path
       FROM product_variants v
       JOIN products p ON p.id = v.product_id
       JOIN categories c ON c.id = p.category_id
       WHERE v.id = ANY($1::bigint[])`,
      [variantIds],
    )

    const variants = new Map(variantRows.map((variant) => [variant.variantId, variant]))
    const preparedItems: Array<OrderItem & { variantId: number }> = []
    let subtotal = 0

    // options effectives des produits concernés (surcharges ou globales).
    const productIds = [...new Set(variantRows.map((variant) => variant.productId))]
    const productChoices = await loadProductChoices(productIds, client)

    for (const requested of input.items) {
      const variant = variants.get(requested.variantId)
      if (!variant || !variant.isActive || !variant.productActive) {
        throw new BadRequestError(`Produit ou variante indisponible : ${requested.variantId}`, 'VARIANT_UNAVAILABLE')
      }

      // le choix doit appartenir aux options actives du produit.
      const allowedChoices = productChoices.get(variant.productId)
      if (
        requested.colorChoice &&
        !(allowedChoices?.colors ?? []).includes(requested.colorChoice)
      ) {
        throw new BadRequestError(
          `Couleur non disponible pour ${variant.productName}`,
          'INVALID_PRODUCT_CHOICE',
        )
      }
      if (
        requested.shapeChoice &&
        !(allowedChoices?.shapes ?? []).includes(requested.shapeChoice)
      ) {
        throw new BadRequestError(
          `Forme non disponible pour ${variant.productName}`,
          'INVALID_PRODUCT_CHOICE',
        )
      }

      // carte personnalisée réservée aux produits de la catégorie "bouquets".
      const cardMessage = requested.cardMessage?.trim() ? requested.cardMessage.trim() : null
      if (cardMessage && variant.categorySlug !== 'bouquets') {
        throw new BadRequestError(
          'La carte personnalisée est réservée aux bouquets.',
          'CARD_NOT_AVAILABLE',
        )
      }

      const stockUpdate = await queryWithClient<{ id: number }>(
        client,
        `UPDATE product_variants
         SET stock_quantity = stock_quantity - $2
         WHERE id = $1 AND (stock_quantity IS NULL OR stock_quantity >= $2)
         RETURNING id`,
        [requested.variantId, requested.quantity],
      )
      if (stockUpdate.length === 0) {
        throw new ConflictError(`Stock insuffisant pour ${variant.productName}`, 'INSUFFICIENT_STOCK')
      }

      const lineTotal = variant.priceAriary * requested.quantity
      subtotal += lineTotal
      preparedItems.push({
        id: 0,
        orderId: 0,
        productId: variant.productId,
        variantId: variant.variantId,
        productName: variant.productName,
        variantLabel: variant.variantLabel,
        unitPriceAriary: variant.priceAriary,
        quantity: requested.quantity,
        lineTotalAriary: lineTotal,
        imagePath: variant.imagePath,
        colorChoice: requested.colorChoice ?? null,
        shapeChoice: requested.shapeChoice ?? null,
        cardMessage,
      })
    }

    let deliveryFee: number | null = 0
    let zoneId: number | null = null
    let neighborhoodId: number | null = null
    let zoneName: string | null = null
    let neighborhoodName: string | null = null

    if (input.delivery.method === 'delivery') {
      const zone = await queryOneWithClient<{
        id: number
        nameFr: string
        feeAriary: number | null
        isActive: boolean
      }>(
        client,
        `SELECT id, name_fr, fee_ariary, is_active
         FROM delivery_zones
         WHERE id = $1`,
        [input.delivery.zoneId],
      )
      if (!zone || !zone.isActive) throw new BadRequestError('Zone de livraison invalide', 'INVALID_ZONE')
      zoneId = zone.id
      zoneName = zone.nameFr
      deliveryFee = zone.feeAriary

      if (input.delivery.neighborhoodId) {
        const neighborhood = await queryOneWithClient<{ id: number; name: string }>(
          client,
          `SELECT id, name
           FROM delivery_neighborhoods
           WHERE id = $1 AND zone_id = $2 AND is_active = true`,
          [input.delivery.neighborhoodId, zone.id],
        )
        if (!neighborhood) throw new BadRequestError('Quartier invalide pour cette zone', 'INVALID_NEIGHBORHOOD')
        neighborhoodId = neighborhood.id
        neighborhoodName = neighborhood.name
      }
    }

    const sequence = await queryOneWithClient<{ value: string; day: string }>(
      client,
      `SELECT nextval('order_number_seq') AS value, to_char(now(), 'YYYYMMDD') AS day`,
    )
    if (!sequence) throw new Error('Impossible de générer le numéro de commande')
    const orderNumber = `IF-${sequence.day}-${String(sequence.value).padStart(5, '0')}`
    const total = subtotal + (deliveryFee ?? 0)

    const order = await queryOneWithClient<OrderRow>(
      client,
      `INSERT INTO orders (
        order_number, payment_method,
        customer_first_name, customer_last_name, customer_email, customer_phone,
        recipient_first_name, recipient_last_name, recipient_phone,
        delivery_method, delivery_zone_id, delivery_neighborhood_id,
        delivery_zone_name, delivery_neighborhood_name,
        delivery_address, postal_code, city, note,
        subtotal_ariary, delivery_fee_ariary, total_ariary
      ) VALUES (
        $1, $2,
        $3, $4, $5, $6,
        $7, $8, $9,
        $10, $11, $12,
        $13, $14,
        $15, $16, $17, $18,
        $19, $20, $21
      )
      RETURNING *`,
      [
        orderNumber,
        input.paymentMethod ?? null,
        input.customer.firstName,
        input.customer.lastName,
        input.customer.email,
        input.customer.phone,
        input.recipient.firstName,
        input.recipient.lastName,
        input.recipient.phone,
        input.delivery.method,
        zoneId,
        neighborhoodId,
        zoneName,
        neighborhoodName,
        input.delivery.address ?? null,
        input.delivery.postalCode ?? null,
        input.delivery.city ?? null,
        input.delivery.note ?? null,
        subtotal,
        deliveryFee,
        total,
      ],
    )
    if (!order) throw new Error('Création de commande impossible')

    const insertedItems: OrderItem[] = []
    for (const item of preparedItems) {
      const inserted = await queryOneWithClient<OrderItem>(
        client,
        `INSERT INTO order_items (
          order_id, product_id, variant_id, product_name, variant_label,
          unit_price_ariary, quantity, line_total_ariary, image_path,
          color_choice, shape_choice, card_message
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
        RETURNING id, order_id, product_id, variant_id, product_name, variant_label,
                  unit_price_ariary, quantity, line_total_ariary, image_path,
                  color_choice, shape_choice, card_message`,
        [
          order.id,
          item.productId,
          item.variantId,
          item.productName,
          item.variantLabel,
          item.unitPriceAriary,
          item.quantity,
          item.lineTotalAriary,
          item.imagePath,
          item.colorChoice,
          item.shapeChoice,
          item.cardMessage,
        ],
      )
      if (inserted) insertedItems.push(inserted)
    }

    await queryWithClient(
      client,
      `INSERT INTO order_status_events (order_id, status, note)
       VALUES ($1, 'pending', 'Commande créée')`,
      [order.id],
    )

    return toOrder(order, insertedItems, [
      {
        id: 0,
        orderId: order.id,
        status: 'pending',
        note: 'Commande créée',
        adminUserId: null,
        createdAt: new Date().toISOString(),
      },
    ])
  })
}

export async function updateOrderStatus(
  orderId: number,
  input: OrderStatusUpdateInput,
  adminUserId: number,
): Promise<Order> {
  return withTransaction(async (client) => {
    const current = await queryOneWithClient<{ status: Order['status'] }>(
      client,
      `SELECT status FROM orders WHERE id = $1 FOR UPDATE`,
      [orderId],
    )
    if (!current) throw new NotFoundError('Commande')
    if (current.status === 'cancelled' && input.status !== 'cancelled') {
      throw new ConflictError('Une commande annulée ne peut pas être réactivée', 'ORDER_CANCELLED')
    }

    if (input.status === 'cancelled' && current.status !== 'cancelled') {
      await queryWithClient(
        client,
        `UPDATE product_variants v
         SET stock_quantity = v.stock_quantity + oi.quantity
         FROM order_items oi
         WHERE oi.order_id = $1
           AND oi.variant_id = v.id
           AND v.stock_quantity IS NOT NULL`,
        [orderId],
      )
    }

    await queryWithClient(
      client,
      `UPDATE orders SET status = $2 WHERE id = $1`,
      [orderId, input.status],
    )
    await queryWithClient(
      client,
      `INSERT INTO order_status_events (order_id, status, note, admin_user_id)
       VALUES ($1, $2, $3, $4)`,
      [orderId, input.status, input.note ?? null, adminUserId],
    )

    const orders = await fetchOrders('WHERE id = $1', [orderId], {
      includeStatusEvents: true,
      db: client,
    })
    if (!orders[0]) throw new NotFoundError('Commande')
    return orders[0]
  })
}

export async function updateOrderPayment(
  orderId: number,
  input: OrderPaymentUpdateInput,
): Promise<Order> {
  const updated = await queryOne<OrderRow>(
    `UPDATE orders
     SET payment_status = $2,
         payment_method = COALESCE($3, payment_method),
         payment_reference = COALESCE($4, payment_reference),
         paid_at = CASE WHEN $2 = 'paid' THEN COALESCE(paid_at, now()) ELSE paid_at END
     WHERE id = $1
     RETURNING *`,
    [orderId, input.paymentStatus, input.paymentMethod ?? null, input.paymentReference ?? null],
  )
  if (!updated) throw new NotFoundError('Commande')
  const items = await loadOrderItems([orderId])
  return toOrder(updated, items.get(orderId) ?? [])
}
