import type { ComponentType, HTMLAttributes, ReactNode } from 'react'
import type {
  BubbleAttributes,
  BubbleBoxAttributesConfig,
  BubbleBoxRendererMatch,
  BubbleContentAttributesConfig,
  BubbleContentRendererMatch,
  BubbleContentResolver,
  BubbleGroupStrategy,
  BubbleStateChange,
  BubbleViewContent,
  BubbleViewMessage,
  BubbleViewRole,
  BubbleViewSlot,
  IndexedBubbleEvent,
} from '@opentiny/tiny-robot-core/bubble'

export type BubbleMessage = BubbleViewMessage
export type BubbleContentProps = BubbleViewContent<ReactNode>
export interface BubbleBoxProps extends BubbleViewSlot {
  children: ReactNode
  attributes: BubbleAttributes
  placement: 'start' | 'end'
  shape: 'corner' | 'rounded' | 'none'
  loading: boolean
}
export interface BubbleErrorProps {
  message: BubbleMessage
}
export type BubbleRoleConfig = BubbleViewRole<
  ReactNode,
  ComponentType<BubbleBoxProps>,
  ComponentType<BubbleContentProps>
>
export interface BubbleProviderProps extends Pick<BubbleRoleConfig, 'fallbackBoxRenderer' | 'fallbackContentRenderer'> {
  children?: ReactNode
  store?: Record<string, unknown>
  boxRendererMatches?: BubbleBoxRendererMatch<ComponentType<BubbleBoxProps>>[]
  contentRendererMatches?: BubbleContentRendererMatch<ComponentType<BubbleContentProps>>[]
  boxAttributes?: BubbleBoxAttributesConfig
  contentAttributes?: BubbleContentAttributesConfig
  errorRenderer?: ComponentType<BubbleErrorProps> | null
}
export interface BubbleOptions<Slot> extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  contentResolver?: BubbleContentResolver<BubbleMessage>
  contentRenderMode?: 'single' | 'split'
  renderPrefix?: (slot: Slot) => ReactNode
  renderSuffix?: (slot: Slot) => ReactNode
  renderAfter?: (slot: Slot) => ReactNode
  renderContentFooter?: (slot: Slot & { contentIndex?: number }) => ReactNode
  onBubbleEvent?: (event: IndexedBubbleEvent) => void
  onStateChange?: (change: BubbleStateChange) => void
}
export type BubbleProps = BubbleOptions<Pick<BubbleViewSlot, 'messages' | 'role'>> &
  BubbleRoleConfig & { message: BubbleMessage }
export interface BubbleListProps extends BubbleOptions<{
  messages: BubbleMessage[]
  role: string
  messageIndexes: number[]
}> {
  messages: BubbleMessage[]
  groupStrategy?: BubbleGroupStrategy<BubbleMessage>
  dividerRole?: string
  fallbackRole?: string
  roleConfigs?: Record<string, BubbleRoleConfig>
  autoScroll?: boolean
}
export interface BubbleListHandle {
  scrollToBottom: (behavior?: ScrollBehavior) => Promise<void>
}
