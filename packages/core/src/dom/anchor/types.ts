import type { AnchorItem, AnchorPlacement, AnchorExpandTrigger, AnchorSearchOptions } from '../../anchor/types'

export interface AnchorProps {
  items: AnchorItem[]
  scrollContainer?: HTMLElement | null
  activeId?: string
  activeOffset?: number
  expanded?: boolean
  searchQuery?: string
  placement?: AnchorPlacement
  expandTrigger?: AnchorExpandTrigger
  /** Pointer hover time before expansion, in milliseconds. Defaults to 300. */
  hoverExpandDelay?: number
  searchOptions?: AnchorSearchOptions
  tooltipDelay?: number
  targetFeedbackClass?: string
  targetFeedbackDuration?: number
  emptyText?: string
}
