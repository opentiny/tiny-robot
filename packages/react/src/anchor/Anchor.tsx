import {
  createAnchorStore,
  type AnchorItem,
  type AnchorItemContext,
  type AnchorMarkerContext,
  type AnchorSearchContext,
} from '@opentiny/tiny-robot-core/anchor'
import { connectAnchor, type AnchorProps as AnchorOptions, type AnchorViewState } from '@opentiny/tiny-robot-core/dom'
import { useMemo, useRef, useState, useSyncExternalStore, type HTMLAttributes, type ReactNode } from 'react'
import { useIsomorphicLayoutEffect } from '../hooks/useIsomorphicLayoutEffect'

export interface AnchorProps extends AnchorOptions, Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'onSelect'> {
  onActiveIdChange?: (id: string | undefined) => void
  onExpandedChange?: (expanded: boolean) => void
  onSearchQueryChange?: (query: string) => void
  onSelect?: (item: AnchorItem) => void
  renderItem?: (context: AnchorItemContext) => ReactNode
  renderMarker?: (context: AnchorMarkerContext) => ReactNode
  renderSearch?: (context: AnchorSearchContext) => ReactNode
  empty?: ReactNode
}

export function Anchor({
  items,
  activeId,
  expanded,
  searchQuery,
  searchOptions,
  expandTrigger,
  placement = 'right',
  scrollContainer,
  activeOffset,
  hoverExpandDelay,
  tooltipDelay,
  targetFeedbackClass,
  targetFeedbackDuration,
  emptyText = 'No matching items',
  onActiveIdChange,
  onExpandedChange,
  onSearchQueryChange,
  onSelect,
  renderItem,
  renderMarker,
  renderSearch,
  empty,
  className,
  ...attrs
}: AnchorProps) {
  const config = useMemo(
    () => ({
      items,
      activeId,
      expanded,
      searchQuery,
      searchOptions,
      expandTrigger,
      onActiveIdChange,
      onExpandedChange,
      onSearchQueryChange,
    }),
    [
      items,
      activeId,
      expanded,
      searchQuery,
      searchOptions,
      expandTrigger,
      onActiveIdChange,
      onExpandedChange,
      onSearchQueryChange,
    ],
  )
  const [store] = useState(() => createAnchorStore(config))
  const internal = useSyncExternalStore(store.subscribe, store.getInternalSnapshot, store.getInternalSnapshot)
  const snapshot = useMemo(() => store.deriveSnapshot(config), [store, internal, config])
  const [view, setView] = useState<AnchorViewState>({})
  const host = useRef<HTMLDivElement>(null)
  const overlay = useRef<HTMLDivElement>(null)
  const nav = useRef<HTMLElement>(null)
  const controller = useRef<ReturnType<typeof connectAnchor>>()
  const select = useRef(onSelect)
  const hasItems = items.length > 0

  useIsomorphicLayoutEffect(() => {
    if (!host.current || !overlay.current || !nav.current) {
      setView({})
      return
    }
    const connected = connectAnchor(host.current, overlay.current, nav.current, store, {
      onSelect: (item) => select.current?.(item),
      onViewChange: setView,
    })
    controller.current = connected
    return () => {
      connected.destroy()
      controller.current = undefined
    }
  }, [store, hasItems])

  useIsomorphicLayoutEffect(() => {
    select.current = onSelect
    store.syncConfig(config, { silentConfigOnly: true })
    controller.current?.update(
      {
        items,
        activeId,
        expandTrigger,
        placement,
        scrollContainer,
        activeOffset,
        hoverExpandDelay,
        tooltipDelay,
        targetFeedbackClass,
        targetFeedbackDuration,
      },
      snapshot,
    )
  }, [
    store,
    config,
    snapshot,
    onSelect,
    placement,
    scrollContainer,
    activeOffset,
    hoverExpandDelay,
    tooltipDelay,
    targetFeedbackClass,
    targetFeedbackDuration,
    hasItems,
    renderSearch,
    renderItem,
    empty,
  ])

  if (!hasItems) return null

  return (
    <div
      {...attrs}
      ref={host}
      className={['tr-anchor', `is-${placement}`, snapshot.expanded && 'is-expanded', className]
        .filter(Boolean)
        .join(' ')}
    >
      <div ref={overlay} className="tr-anchor__overlay" data-testid="anchor-overlay">
        {snapshot.expanded && searchOptions && (
          <div className="tr-anchor__search-cap">
            {renderSearch ? (
              renderSearch({ searchQuery: snapshot.searchQuery, setSearchQuery: store.setSearchQuery, searchOptions })
            ) : (
              <input
                className="tr-anchor__search"
                type="search"
                value={snapshot.searchQuery}
                placeholder={searchOptions.placeholder ?? 'Search'}
                aria-label={searchOptions.placeholder?.trim() || 'Search content navigation'}
                data-testid="anchor-search"
                onChange={(event) => store.setSearchQuery(event.currentTarget.value)}
              />
            )}
          </div>
        )}
        <div className="tr-anchor__surface">
          <nav ref={nav} className="tr-anchor__panel" aria-label="Content navigation">
            <ul className="tr-anchor__list" role="list">
              {snapshot.expanded && !snapshot.filteredItems.length && (
                <li className="tr-anchor__empty" aria-live="polite">
                  {empty ?? emptyText}
                </li>
              )}
              {snapshot.filteredItems.map(({ item, segments }) => {
                const active = snapshot.activeId === item.id
                const highlighted = snapshot.highlightedId === item.id
                const hovered = view.hoveredId === item.id
                const rowClass = [
                  'tr-anchor__list-item',
                  `is-${placement}`,
                  active && 'is-active',
                  snapshot.expanded && 'is-expanded',
                  highlighted && 'is-highlighted',
                  hovered && 'is-hovered',
                ]
                  .filter(Boolean)
                  .join(' ')
                return (
                  <li key={item.id} className={rowClass}>
                    <button
                      type="button"
                      className="tr-anchor__item"
                      data-item-id={item.id}
                      aria-current={active ? 'location' : undefined}
                      aria-label={item.label}
                      tabIndex={highlighted ? 0 : -1}
                    >
                      <span className="tr-anchor__marker-slot">
                        {renderMarker ? renderMarker({ item, active }) : <span className="tr-anchor__marker" />}
                      </span>
                      <span className="tr-anchor__item-content">
                        {renderItem ? (
                          renderItem({
                            item,
                            segments: segments.map((segment) => ({ ...segment })),
                            active,
                            expanded: snapshot.expanded,
                            highlighted: highlighted || hovered,
                          })
                        ) : (
                          <span className="tr-anchor__item-label">
                            {segments.map((segment, index) =>
                              segment.highlighted ? (
                                <mark key={index} className="tr-anchor__highlight">
                                  {segment.text}
                                </mark>
                              ) : (
                                segment.text
                              ),
                            )}
                          </span>
                        )}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </nav>
        </div>
        {view.tooltip && (
          <div role="tooltip" className={`tr-anchor__tooltip is-${placement}`} style={{ top: view.tooltip.top }}>
            {view.tooltip.text}
          </div>
        )}
      </div>
    </div>
  )
}
