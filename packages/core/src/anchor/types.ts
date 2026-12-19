export interface AnchorItem {
  id: string
  label: string
  searchText?: string
  tooltipText?: string
  meta?: Record<string, unknown>
}

export interface AnchorHighlightSegment {
  text: string
  highlighted: boolean
}

export type AnchorSearchMatcher = (item: AnchorItem, searchQuery: string) => false | AnchorHighlightSegment[]

export type AnchorPlacement = 'left' | 'right'
export type AnchorExpandTrigger = 'hover' | 'manual'

export interface AnchorSearchOptions {
  placeholder?: string
  matcher?: AnchorSearchMatcher
  clearOnCollapse?: boolean
}

export interface AnchorStoreConfig {
  items: readonly AnchorItem[]
  activeId?: string
  expanded?: boolean
  expandTrigger?: AnchorExpandTrigger
  searchQuery?: string
  searchOptions?: AnchorSearchOptions
  onActiveIdChange?: (value: string | undefined) => void
  onExpandedChange?: (value: boolean) => void
  onSearchQueryChange?: (value: string) => void
}

export interface AnchorFilteredItem {
  readonly item: AnchorItem
  readonly segments: readonly Readonly<AnchorHighlightSegment>[]
}

export interface AnchorSnapshot {
  readonly activeId?: string
  readonly expanded: boolean
  readonly searchQuery: string
  readonly filteredItems: readonly AnchorFilteredItem[]
  readonly highlightedId?: string
}

export interface AnchorMarkerContext {
  item: AnchorItem
  active: boolean
}

export interface AnchorItemContext extends AnchorMarkerContext {
  segments: AnchorHighlightSegment[]
  expanded: boolean
  highlighted: boolean
}

export interface AnchorSearchContext {
  searchQuery: string
  setSearchQuery: (value: string) => void
  searchOptions: AnchorSearchOptions
}
