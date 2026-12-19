<script setup lang="ts">
import { createAnchorStore } from '@opentiny/tiny-robot-core/anchor'
import { connectAnchor, type AnchorViewState } from '@opentiny/tiny-robot-core/dom'
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, watch, watchEffect } from 'vue'
import type { AnchorEmits, AnchorProps, AnchorSearchMatcher, AnchorSlots } from './index.type'
import '@opentiny/tiny-robot-styles/anchor.css'

defineOptions({ name: 'TrAnchor' })

const props = withDefaults(defineProps<AnchorProps>(), {
  placement: 'right',
  expandTrigger: 'hover',
  hoverExpandDelay: 300,
  activeOffset: 120,
  tooltipDelay: 260,
  targetFeedbackDuration: 700,
  emptyText: 'No matching items',
})
const emit = defineEmits<AnchorEmits>()
defineSlots<AnchorSlots>()

const host = ref<HTMLElement | null>(null)
const overlay = ref<HTMLElement | null>(null)
const nav = ref<HTMLElement | null>(null)
// Track field edits and array membership without walking application-owned metadata.
const directory = shallowRef([...props.items])
watch(
  () => props.items.map((item) => [item, item.id, item.label, item.searchText, item.tooltipText]),
  () => {
    directory.value = [...props.items]
  },
)
const store = createAnchorStore({ items: directory.value })
const snapshot = shallowRef(store.getSnapshot())
const localQuery = ref('')
watch(
  () => props.searchQuery,
  () => {
    localQuery.value = ''
  },
)
const view = shallowRef<AnchorViewState>({})
const unsubscribe = store.subscribe(() => {
  snapshot.value = store.getSnapshot()
})

const tooltip = computed(() => view.value.tooltip)
const controller = shallowRef<ReturnType<typeof connectAnchor>>()

// Run the custom filter in Vue's reactive context, including dependencies
// read only after the user types into an uncontrolled search field.
const customMatcher = computed(() => props.searchOptions?.matcher)
const effectiveQuery = computed(() => props.searchQuery ?? localQuery.value)
const trackedMatcher = computed<AnchorSearchMatcher | undefined>(() => {
  const matcher = customMatcher.value
  if (!matcher) return
  const query = effectiveQuery.value.trim()
  const matches = new Map(
    directory.value.map((item) => {
      const segments = matcher(item, query)
      // A matcher can reuse its buffer. Read reactive fields before the next call.
      return [item, segments && segments.map((segment) => ({ ...segment }))] as const
    }),
  )
  return (item) => matches.get(item) ?? false
})

watchEffect(() => {
  store.syncConfig({
    items: directory.value,
    activeId: props.activeId,
    expanded: props.expanded,
    expandTrigger: props.expandTrigger,
    searchQuery: effectiveQuery.value,
    searchOptions: props.searchOptions && {
      ...props.searchOptions,
      matcher: trackedMatcher.value,
    },
    onActiveIdChange: (id) => emit('update:activeId', id),
    onExpandedChange: (expanded) => emit('update:expanded', expanded),
    onSearchQueryChange: (query) => {
      if (props.searchQuery === undefined) localQuery.value = query
      emit('update:searchQuery', query)
    },
  })
})

watch(
  [host, overlay, nav],
  ([root, panel, directory], _, cleanup) => {
    if (!root || !panel || !directory) return
    const connected = connectAnchor(root, panel, directory, store, {
      onSelect: (item) => emit('select', item),
      onViewChange: (state) => {
        view.value = state
      },
    })
    controller.value = connected
    cleanup(() => {
      connected.destroy()
      controller.value = undefined
      view.value = {}
    })
  },
  { flush: 'post' },
)

watchEffect(
  () => {
    // Read the snapshot so the controller sees the DOM after each relevant render.
    const rendered = snapshot.value
    controller.value?.update({ ...props, items: directory.value }, rendered)
  },
  { flush: 'post' },
)

// Keep the composing text through parent re-renders, including a rejected query update.
const composingQuery = ref<string>()
function endComposition(event: Event) {
  composingQuery.value = undefined
  void reconcileSearch(event.target as HTMLInputElement)
}

// Wait for the parent to accept the edit. Only write rejected values, preserving the caret.
async function reconcileSearch(input: HTMLInputElement) {
  await nextTick()
  if (
    composingQuery.value === undefined &&
    props.searchQuery !== undefined &&
    input.value !== snapshot.value.searchQuery
  ) {
    input.value = snapshot.value.searchQuery
  }
}

function handleSearch(event: Event) {
  const input = event.target as HTMLInputElement
  const composing = (event as InputEvent).isComposing
  composingQuery.value = composing ? input.value : undefined
  store.setSearchQuery(input.value)
  if (!composing) void reconcileSearch(input)
}

onBeforeUnmount(unsubscribe)
</script>

<template>
  <div
    v-if="directory.length"
    ref="host"
    :class="['tr-anchor', `is-${placement}`, { 'is-expanded': snapshot.expanded }]"
  >
    <div ref="overlay" class="tr-anchor__overlay" data-testid="anchor-overlay">
      <div v-if="snapshot.expanded && searchOptions" class="tr-anchor__search-cap">
        <slot
          name="search"
          :searchQuery="snapshot.searchQuery"
          :setSearchQuery="store.setSearchQuery"
          :searchOptions="searchOptions"
        >
          <input
            class="tr-anchor__search"
            type="search"
            :value="composingQuery ?? snapshot.searchQuery"
            :placeholder="searchOptions.placeholder ?? 'Search'"
            :aria-label="searchOptions.placeholder?.trim() || 'Search content navigation'"
            data-testid="anchor-search"
            @input="handleSearch"
            @compositionend="endComposition"
            @blur="endComposition"
          />
        </slot>
      </div>

      <div class="tr-anchor__surface">
        <nav ref="nav" class="tr-anchor__panel" aria-label="Content navigation">
          <ul class="tr-anchor__list" role="list">
            <li v-if="snapshot.expanded && !snapshot.filteredItems.length" class="tr-anchor__empty" aria-live="polite">
              <slot name="empty">{{ emptyText }}</slot>
            </li>
            <li
              v-for="{ item, segments } in snapshot.filteredItems"
              :key="item.id"
              :class="[
                'tr-anchor__list-item',
                `is-${placement}`,
                {
                  'is-active': snapshot.activeId === item.id,
                  'is-expanded': snapshot.expanded,
                  'is-highlighted': snapshot.highlightedId === item.id,
                  'is-hovered': view.hoveredId === item.id,
                },
              ]"
            >
              <button
                type="button"
                class="tr-anchor__item"
                :data-item-id="item.id"
                :aria-current="snapshot.activeId === item.id ? 'location' : undefined"
                :aria-label="item.label"
                :tabindex="snapshot.highlightedId === item.id ? 0 : -1"
              >
                <span class="tr-anchor__marker-slot">
                  <slot name="marker" :item="item" :active="snapshot.activeId === item.id">
                    <span class="tr-anchor__marker" />
                  </slot>
                </span>
                <span class="tr-anchor__item-content">
                  <slot
                    name="item"
                    :item="item"
                    :segments="segments.map((segment) => ({ ...segment }))"
                    :active="snapshot.activeId === item.id"
                    :expanded="snapshot.expanded"
                    :highlighted="snapshot.highlightedId === item.id || view.hoveredId === item.id"
                  >
                    <span class="tr-anchor__item-label">
                      <template v-for="(segment, index) in segments" :key="index">
                        <mark v-if="segment.highlighted" class="tr-anchor__highlight">{{ segment.text }}</mark>
                        <template v-else>{{ segment.text }}</template>
                      </template>
                    </span>
                  </slot>
                </span>
              </button>
            </li>
          </ul>
        </nav>
      </div>
      <div
        v-if="tooltip"
        role="tooltip"
        :class="['tr-anchor__tooltip', `is-${placement}`]"
        :style="{ top: `${tooltip.top}px` }"
      >
        {{ tooltip.text }}
      </div>
    </div>
  </div>
</template>
