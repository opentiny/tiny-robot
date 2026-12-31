import type { TemplateRef } from '@angular/core'
import type {
  BubbleAttributes,
  BubbleViewContent,
  BubbleViewRole,
  BubbleViewMessage,
  BubbleViewSlot,
} from '@opentiny/tiny-robot-core/bubble'

export type BubbleMessage = BubbleViewMessage
export const BubbleRenderers = { Box: 'box', Text: 'text', Image: 'image', Loading: 'loading', Error: 'error' } as const

/** A deferred fragment. The outlet supplies the provider at the actual insertion point. */
export interface BubbleBody {
  template: TemplateRef<Record<string, unknown>>
  context: Record<string, unknown>
}
export type BubbleContentContext = BubbleViewContent<BubbleBody>
export interface BubbleBoxContext extends BubbleViewSlot {
  body: BubbleBody
  attributes: BubbleAttributes
  placement: 'start' | 'end'
  shape: 'corner' | 'rounded' | 'none'
}
export interface BubbleErrorContext {
  message: BubbleMessage
}
export type BubbleBoxRenderer = 'box' | TemplateRef<BubbleBoxContext>
export type BubbleContentRenderer = 'text' | 'image' | 'loading' | TemplateRef<BubbleContentContext>
export type BubbleErrorRenderer = 'error' | TemplateRef<BubbleErrorContext>
export type BubbleRoleConfig = BubbleViewRole<TemplateRef<unknown>, BubbleBoxRenderer, BubbleContentRenderer>
