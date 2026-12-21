import { defaultAnchorSearchMatcher } from './search'
import type { AnchorFilteredItem, AnchorSnapshot, AnchorStoreConfig } from './types'

type NavigationKey = 'ArrowDown' | 'ArrowUp' | 'Home' | 'End'

export function createAnchorStore(initialConfig: AnchorStoreConfig) {
  let config = initialConfig
  let localActiveId = config.activeId
  let localExpanded = false
  let localQuery = ''
  let keyboardId: string | undefined
  const listeners = new Set<() => void>()

  function filterItems(items: AnchorStoreConfig['items'], matcher: typeof defaultAnchorSearchMatcher, query: string) {
    const keyword = query.trim()
    return Object.freeze(
      items.flatMap<AnchorFilteredItem>((item) => {
        const segments = matcher(item, keyword)
        const matched = Array.isArray(segments) && segments.length > 0
        if (keyword && !matched) return []
        const label = matched ? segments : [{ text: item.label, highlighted: false }]
        return [Object.freeze({ item, segments: Object.freeze(label.map((segment) => Object.freeze({ ...segment }))) })]
      }),
    )
  }

  function snapshotFor(next: AnchorStoreConfig, previous?: AnchorSnapshot): AnchorSnapshot {
    const activeId = next.activeId ?? (next.activeId === config.activeId ? localActiveId : undefined)
    const expanded =
      next.expandTrigger === 'manual'
        ? (next.expanded ?? false)
        : next.items.length > 0 && config.expandTrigger !== 'manual' && localExpanded
    const searchQuery = next.searchQuery ?? (config.searchQuery === undefined ? localQuery : '')
    const matcher = next.searchOptions?.matcher ?? defaultAnchorSearchMatcher
    const sameFilter =
      previous &&
      next.items === filterInputs.items &&
      searchQuery === previous.searchQuery &&
      matcher === filterInputs.matcher
    const filteredItems = sameFilter ? previous.filteredItems : filterItems(next.items, matcher, searchQuery)
    const hasItem = (id?: string) => filteredItems.some(({ item }) => item.id === id)
    const useKeyboardId =
      (!activeId || activeId === previous?.activeId) && (sameFilter || !hasItem(activeId)) && hasItem(keyboardId)
    const highlightedId = useKeyboardId ? keyboardId : hasItem(activeId) ? activeId : filteredItems[0]?.item.id
    if (
      sameFilter &&
      activeId === previous.activeId &&
      expanded === previous.expanded &&
      highlightedId === previous.highlightedId
    ) {
      return previous
    }
    return Object.freeze({ activeId, expanded, searchQuery, filteredItems, highlightedId })
  }

  let filterInputs = { items: config.items, matcher: config.searchOptions?.matcher ?? defaultAnchorSearchMatcher }
  let snapshot = snapshotFor(config)

  function publish(next: AnchorSnapshot, silent = false) {
    if (next === snapshot) return
    snapshot = next
    if (!silent) {
      for (const listener of [...listeners]) {
        if (listeners.has(listener)) listener()
      }
    }
  }

  function deriveSnapshot(next: AnchorStoreConfig) {
    return snapshotFor(next, snapshot)
  }

  function syncConfig(next: AnchorStoreConfig, options?: { silentConfigOnly?: boolean }) {
    const derived = deriveSnapshot(next)
    if (!next.items.length || next.expandTrigger === 'manual') localExpanded = false
    if (next.searchQuery !== undefined) localQuery = ''
    if (next.activeId !== config.activeId) localActiveId = next.activeId
    if (
      (derived.activeId && derived.activeId !== snapshot.activeId) ||
      (derived.filteredItems !== snapshot.filteredItems && derived.highlightedId !== keyboardId)
    ) {
      keyboardId = undefined
    }
    config = next
    filterInputs = { items: next.items, matcher: next.searchOptions?.matcher ?? defaultAnchorSearchMatcher }
    publish(derived, options?.silentConfigOnly)
  }

  function setActiveId(id: string | undefined) {
    if (id === snapshot.activeId) return
    if (config.activeId === undefined) {
      localActiveId = id
      if (id) keyboardId = undefined
      publish(deriveSnapshot(config))
    }
    config.onActiveIdChange?.(id)
  }

  function setSearchQuery(query: string) {
    if (config.searchQuery === undefined && localQuery !== query) {
      localQuery = query
      const next = deriveSnapshot(config)
      if (next.highlightedId !== keyboardId) keyboardId = undefined
      publish(next)
    }
    config.onSearchQueryChange?.(query)
  }

  function setExpanded(expanded: boolean) {
    if (snapshot.expanded === expanded) return
    const automatic = config.expandTrigger !== 'manual'
    if (automatic) {
      localExpanded = expanded
      publish(deriveSnapshot(config))
    }
    config.onExpandedChange?.(expanded)
    if (
      automatic &&
      !expanded &&
      !snapshot.expanded &&
      config.expandTrigger !== 'manual' &&
      config.searchOptions?.clearOnCollapse &&
      snapshot.searchQuery
    )
      setSearchQuery('')
  }

  function moveFocus(key: NavigationKey, focusedId?: string) {
    const { filteredItems, highlightedId } = snapshot
    const current = filteredItems.findIndex(({ item }) => item.id === (focusedId ?? highlightedId))
    const last = filteredItems.length - 1
    const destination = { Home: 0, End: last, ArrowDown: current + 1, ArrowUp: current - 1 }[key]
    keyboardId = filteredItems[Math.max(0, Math.min(last, destination))]?.item.id
    publish(deriveSnapshot(config))
    return keyboardId
  }

  const getSnapshot = () => snapshot

  return {
    getSnapshot,
    getInternalSnapshot: getSnapshot,
    deriveSnapshot,
    syncConfig,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    setActiveId,
    setExpanded,
    setSearchQuery,
    moveFocus,
  }
}
