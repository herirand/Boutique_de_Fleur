// NOUVEAU : charge et expose le catalogue public de l'API à tout le storefront.
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { ApiBootstrap, ApiProduct } from '@/api/types'
import { apiErrorMessage, apiFetch } from '@/lib/api'

type ShopContextValue = {
  data: ApiBootstrap | null
  products: ApiProduct[]
  loading: boolean
  error: string
  reload: () => Promise<void>
}

const ShopContext = createContext<ShopContextValue | null>(null)

export function ShopProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<ApiBootstrap | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const bootstrap = await apiFetch<ApiBootstrap>('/bootstrap', { auth: false })
      setData(bootstrap)
    } catch (caught) {
      setError(apiErrorMessage(caught))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  const products = useMemo(
    () => (data ? data.products.filter((product) => product.isActive) : []),
    [data],
  )

  return (
    <ShopContext.Provider value={{ data, products, loading, error, reload: load }}>
      {children}
    </ShopContext.Provider>
  )
}

export function useShop(): ShopContextValue {
  const value = useContext(ShopContext)
  if (!value) throw new Error('useShop doit être utilisé dans ShopProvider.')
  return value
}
