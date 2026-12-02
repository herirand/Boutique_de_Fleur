// NOUVEAU : panier réel avec variantes et quantités, conservé en mémoire.
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'

export type CartLine = {
  productId: number
  variantId: number
  name: string
  detail: string
  priceAriary: number
  image: string
  quantity: number
  stockQuantity: number | null
}

export type NewCartLine = Omit<CartLine, 'quantity'>

type CartContextValue = {
  items: CartLine[]
  count: number
  subtotal: number
  addItem: (item: NewCartLine, quantity: number) => void
  setQuantity: (variantId: number, quantity: number) => void
  removeItem: (variantId: number) => void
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
    setItems((current) => {
      const existing = current.find((line) => line.variantId === item.variantId)
      if (existing) {
        return current.map((line) =>
          line.variantId === item.variantId
            ? { ...line, quantity: capQuantity(item, line.quantity + quantity) }
            : line,
        )
      }
      return [...current, { ...item, quantity: capQuantity(item, quantity) }]
    })
  }

  const setQuantity = (variantId: number, quantity: number) => {
    setItems((current) =>
      current.map((line) =>
        line.variantId === variantId
          ? { ...line, quantity: capQuantity(line, quantity) }
          : line,
      ),
    )
  }

  const removeItem = (variantId: number) => {
    setItems((current) => current.filter((line) => line.variantId !== variantId))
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
