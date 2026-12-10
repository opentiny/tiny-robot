import { describe, expect, it, vi } from 'vitest'
import {
  createAnchorStore,
  defaultAnchorSearchMatcher,
  type AnchorItem,
  type AnchorSnapshot,
  type AnchorStoreConfig,
} from '../src/anchor'
import { assertCoreStoreInvariants } from './helpers/storeContract'

const items: AnchorItem[] = [
  { id: 'intro', label: 'Introduction' },
  { id: 'notes', label: 'Release Notes', searchText: 'changelog' },
  { id: 'end', label: 'Summary' },
]
const config: AnchorStoreConfig = { items }

describe('Anchor store', () => {
  it('keeps stable historical snapshots and honors a rejected search request', () => {
    assertCoreStoreInvariants({
      createUncontrolled: () => createAnchorStore(config),
      triggerNoop: (store) => store.setSearchQuery(''),
      triggerChange: (store) => store.setSearchQuery('notes'),
      triggerSecondChange: (store) => store.setSearchQuery(''),
      readValue: (snapshot: AnchorSnapshot) => snapshot.filteredItems,
      sameConfig: config,
      controlled: {
        syncConfigBeforeAttempt: true,
        createControlled: () => {
          const onSearchQueryChange = vi.fn()
          const lockedConfig: AnchorStoreConfig = { items, searchQuery: 'summary', onSearchQueryChange }
          return {
            store: createAnchorStore({ items, searchQuery: 'intro' }),
            lockedConfig,
            expectedLockedValue: createAnchorStore(lockedConfig).getSnapshot().filteredItems,
            getCallbackCount: () => onSearchQueryChange.mock.calls.length,
          }
        },
        triggerAttemptedChange: (store) => store.setSearchQuery('notes'),
      },
    })
  })

  it('derives new inputs before commit and emits manual expansion and active requests without a local change', () => {
    const onActiveIdChange = vi.fn()
    const onExpandedChange = vi.fn()
    const controlled = {
      items,
      activeId: 'intro',
      expandTrigger: 'manual' as const,
      onActiveIdChange,
      onExpandedChange,
    }
    const store = createAnchorStore(controlled)
    const first = store.getSnapshot()
    store.setActiveId('intro')
    expect(onActiveIdChange).not.toHaveBeenCalled()
    store.setActiveId('notes')
    store.setExpanded(true)
    expect(onActiveIdChange).toHaveBeenCalledExactlyOnceWith('notes')
    expect(onExpandedChange).toHaveBeenCalledExactlyOnceWith(true)
    expect(store.getSnapshot()).toBe(first)

    const next = { ...controlled, activeId: 'notes', expanded: true }
    expect(store.deriveSnapshot(next)).toMatchObject({ activeId: 'notes', expanded: true })
    expect(store.getSnapshot()).toBe(first)
    store.syncConfig(next, { silentConfigOnly: true })
    expect(store.getSnapshot()).toMatchObject({ activeId: 'notes', expanded: true })
    store.syncConfig({ items })
    expect(store.getSnapshot()).toMatchObject({ activeId: undefined, expanded: false })
  })

  it('clamps navigation and resets highlight on active and search changes', () => {
    const store = createAnchorStore(config)
    expect(store.moveFocus('ArrowUp')).toBe('intro')
    expect(store.moveFocus('ArrowDown')).toBe('notes')
    expect(store.moveFocus('End')).toBe('end')
    expect(store.moveFocus('ArrowDown')).toBe('end')
    expect(store.moveFocus('Home')).toBe('intro')
    expect(store.moveFocus('ArrowDown', 'notes')).toBe('end')
    store.setActiveId('notes')
    expect(store.getSnapshot().highlightedId).toBe('notes')
    store.moveFocus('Home')
    store.setSearchQuery('note')
    expect(store.getSnapshot().highlightedId).toBe('notes')
    store.setSearchQuery('missing')
    expect(store.moveFocus('End')).toBeUndefined()

    store.setSearchQuery('')
    store.setActiveId(undefined)
    expect(store.moveFocus('End')).toBe('end')
    store.syncConfig({ items: [...items] })
    expect(store.getSnapshot().highlightedId).toBe('end')
  })

  it('publishes state before events and preserves query on collapse unless configured to clear it', () => {
    const observed: unknown[] = []
    const store = createAnchorStore({
      items,
      onExpandedChange: () => observed.push(store.getSnapshot().expanded),
      onSearchQueryChange: () => observed.push(store.getSnapshot().searchQuery),
    })
    store.setExpanded(true)
    store.setSearchQuery('intro')
    store.setExpanded(false)
    expect(observed).toEqual([true, 'intro', false])

    const onSearchQueryChange = vi.fn()
    store.syncConfig({ items, searchQuery: 'intro', searchOptions: { clearOnCollapse: true }, onSearchQueryChange })
    store.setExpanded(false)
    expect(onSearchQueryChange).toHaveBeenCalledExactlyOnceWith('')
    expect(store.getSnapshot().searchQuery).toBe('intro')
  })

  it('falls back to the original label for blank queries and empty matcher results', () => {
    const fallback = [{ text: 'Release Notes', highlighted: false }]
    expect(defaultAnchorSearchMatcher(items[1], '   ')).toEqual(fallback)
    for (const result of [false as const, []]) {
      const store = createAnchorStore({ items, searchOptions: { matcher: () => result } })
      expect(store.getSnapshot().filteredItems[1].segments).toEqual(fallback)
    }
  })

  it('filters by label and search text and freezes its own copies of custom segments', () => {
    expect(defaultAnchorSearchMatcher(items[1], ' RELEASE ')).toEqual([
      { text: 'Release', highlighted: true },
      { text: ' Notes', highlighted: false },
    ])
    expect(defaultAnchorSearchMatcher(items[1], '  NOTES ')).toEqual([
      { text: 'Release ', highlighted: false },
      { text: 'Notes', highlighted: true },
    ])
    expect(defaultAnchorSearchMatcher(items[1], 'changelog')).toEqual([{ text: 'Release Notes', highlighted: false }])
    expect(defaultAnchorSearchMatcher(items[0], 'changelog')).toBe(false)
    const segment = { text: 'original', highlighted: true }
    const store = createAnchorStore({
      items,
      searchOptions: { matcher: (item, query) => (item.id === query ? [segment] : []) },
    })
    expect(store.getSnapshot().filteredItems).toHaveLength(3)
    store.setSearchQuery('notes')
    const entry = store.getSnapshot().filteredItems[0]
    segment.text = 'changed'
    expect(entry.item).toBe(items[1])
    expect(entry.segments).toEqual([{ text: 'original', highlighted: true }])
    expect(Object.isFrozen(entry.segments[0])).toBe(true)
  })
})
