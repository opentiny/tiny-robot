import type { VNode } from 'vue'
import type { AnchorHighlightSegment, AnchorItem, AnchorSearchOptions } from '@opentiny/tiny-robot-core/anchor'

export type {
  AnchorExpandTrigger,
  AnchorHighlightSegment,
  AnchorItem,
  AnchorPlacement,
  AnchorSearchMatcher,
  AnchorSearchOptions,
} from '@opentiny/tiny-robot-core/anchor'

export type { AnchorProps } from '@opentiny/tiny-robot-core/dom'

export interface AnchorEmits {
  'update:activeId': [value: string | undefined]
  'update:expanded': [value: boolean]
  'update:searchQuery': [value: string]
  select: [item: AnchorItem]
}

export interface AnchorSlots {
  item?: (slotProps: {
    item: AnchorItem
    segments: AnchorHighlightSegment[]
    active: boolean
    expanded: boolean
    highlighted: boolean
  }) => VNode | VNode[]
  marker?: (slotProps: { item: AnchorItem; active: boolean }) => VNode | VNode[]
  search?: (slotProps: {
    searchQuery: string
    setSearchQuery: (value: string) => void
    searchOptions: AnchorSearchOptions
  }) => VNode | VNode[]
  empty?: () => VNode | VNode[]
}
