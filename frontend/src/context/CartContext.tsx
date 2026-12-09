import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'

export type CartLine = {
  productId: number
  variantId: number
  colorChoice: string
  shapeChoice: string
  cardMessage: string
  name: string
  detail: string
  priceAriary: number
  image: string
  quantity: number
  stockQuantity: number | null
}

export type NewCartLine = Omit<
  CartLine,
  'quantity' | 'colorChoice' | 'shapeChoice' | 'cardMessage'
> & {
  colorChoice?: string
  shapeChoice?: string
  cardMessage?: string
}

export type CartLineKey = string

export function lineKey(
  line: Pick<CartLine, 'variantId' | 'colorChoice' | 'shapeChoice' | 'cardMessage'>,
): string {
  return `${line.variantId}::${line.colorChoice}::${line.shapeChoice}::${line.cardMessage}`
}

type CartContextValue = {
  items: CartLine[]
  count: number
  subtotal: number
  addItem: (item: NewCartLine, quantity: number) => void
  setQuantity: (key: CartLineKey, quantity: number) => void
  removeItem: (key: CartLineKey) => void
  clear: () => void
}

const CartContext = createContext<CartContextValue | null>(null)

function capQuantity(line: NewCartLine, quantity: number): number {
  const next = Math.max(1, Math.trunc(quantity))
  if (line.stockQuantity === null) return next
  return Math.max(1, Math.min(next, Math.max(1, line.stockQuantity)))
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartLine[]>([])

  const addItem = (item: NewCartLine, quantity: number) => {
    const normalized = {
      ...item,
      colorChoice: item.colorChoice ?? '',
      shapeChoice: item.shapeChoice ?? '',
      cardMessage: item.cardMessage?.trim() ?? '',
    }
    setItems((current) => {
      const key = lineKey(normalized)
      const existing = current.find((line) => lineKey(line) === key)
      if (existing) {
        return current.map((line) =>
          lineKey(line) === key
            ? { ...line, quantity: capQuantity(normalized, line.quantity + quantity) }
            : line,
        )
      }
      return [...current, { ...normalized, quantity: capQuantity(normalized, quantity) }]
    })
  }

  const setQuantity = (key: CartLineKey, quantity: number) => {
    setItems((current) =>
      current.map((line) =>
        lineKey(line) === key
          ? { ...line, quantity: capQuantity(line, quantity) }
          : line,
      ),
    )
  }

  const removeItem = (key: CartLineKey) => {
    setItems((current) => current.filter((line) => lineKey(line) !== key))
  }

  const clear = () => setItems([])

  const count = useMemo(
    () => items.reduce((total, line) => total + line.quantity, 0),
    [items],
  )
  const subtotal = useMemo(
    () => items.reduce((total, line) => total + line.priceAriary * line.quantity, 0),
    [items],
  )

  return (
    <CartContext.Provider
      value={{ items, count, subtotal, addItem, setQuantity, removeItem, clear }}
    >
      {children}
    </CartContext.Provider>
  )
}

export function useCart(): CartContextValue {
  const value = useContext(CartContext)
  if (!value) throw new Error('useCart doit être utilisé dans CartProvider.')
  return value
}
