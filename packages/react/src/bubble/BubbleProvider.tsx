import { createContext, useContext, useMemo, useState, type ComponentType, type ReactNode } from 'react'
import { createBasicBubbleRendererMatches, orderBubbleRendererMatches } from '@opentiny/tiny-robot-core/bubble'
import type { BubbleProviderProps, BubbleBoxProps, BubbleContentProps } from './types'
import { BubbleRenderers } from './renderers'

const defaults = createBasicBubbleRendererMatches<ComponentType<BubbleBoxProps>, ComponentType<BubbleContentProps>>(
  BubbleRenderers,
)
const Store = createContext<Record<string, unknown> | null>(null)
export const RendererContext = createContext<BubbleProviderProps & typeof defaults>(defaults)

export function useBubbleStore() {
  const store = useContext(Store)
  if (!store) throw new Error('useBubbleStore requires a Bubble, BubbleList or BubbleProvider')
  return store
}

export function BubbleStore({ initial, children }: { initial?: Record<string, unknown>; children: ReactNode }) {
  const parent = useContext(Store)
  const [value] = useState(() => ({}))
  return <Store.Provider value={parent ?? initial ?? value}>{children}</Store.Provider>
}

export function BubbleProvider({
  children,
  store,
  boxRendererMatches,
  contentRendererMatches,
  ...config
}: BubbleProviderProps) {
  const box = useMemo(() => orderBubbleRendererMatches(boxRendererMatches, defaults.box), [boxRendererMatches])
  const content = useMemo(
    () => orderBubbleRendererMatches(contentRendererMatches, defaults.content),
    [contentRendererMatches],
  )
  return (
    <BubbleStore initial={store}>
      <RendererContext.Provider value={{ ...config, box, content }}>{children}</RendererContext.Provider>
    </BubbleStore>
  )
}
