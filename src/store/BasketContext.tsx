import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

export type BasketLine = { productId: string; quantity: number; finish: string }
type BasketContextValue = {
  items: BasketLine[]
  count: number
  addItem: (productId: string, finish: string) => void
  setQuantity: (productId: string, finish: string, quantity: number) => void
  removeItem: (productId: string, finish: string) => void
}

const BasketContext = createContext<BasketContextValue | null>(null)
const storageKey = 'makerx-basket'

function readBasket(): BasketLine[] {
  try {
    const stored = localStorage.getItem(storageKey)
    return stored ? JSON.parse(stored) as BasketLine[] : []
  } catch {
    return []
  }
}

export function BasketProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<BasketLine[]>(readBasket)

  useEffect(() => {
    localStorage.setItem(storageKey, JSON.stringify(items))
  }, [items])

  const value = useMemo<BasketContextValue>(() => ({
    items,
    count: items.reduce((sum, item) => sum + item.quantity, 0),
    addItem: (productId, finish) => setItems((current) => {
      const found = current.find((line) => line.productId === productId && line.finish === finish)
      return found
        ? current.map((line) => line === found ? { ...line, quantity: line.quantity + 1 } : line)
        : [...current, { productId, finish, quantity: 1 }]
    }),
    setQuantity: (productId, finish, quantity) => setItems((current) => current.flatMap((line) =>
      line.productId === productId && line.finish === finish
        ? (quantity > 0 ? [{ ...line, quantity }] : [])
        : [line],
    )),
    removeItem: (productId, finish) => setItems((current) => current.filter((line) => line.productId !== productId || line.finish !== finish)),
  }), [items])

  return <BasketContext.Provider value={value}>{children}</BasketContext.Provider>
}

export function useBasket() {
  const value = useContext(BasketContext)
  if (!value) throw new Error('useBasket must be used inside BasketProvider')
  return value
}
