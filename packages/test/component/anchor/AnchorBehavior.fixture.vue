<script setup lang="ts">
import { computed, ref } from 'vue'
import { Anchor } from '@opentiny/tiny-robot'
import type { AnchorExpandTrigger, AnchorItem, AnchorPlacement, AnchorSearchMatcher } from '@opentiny/tiny-robot'

import { anchorItems } from './AnchorBehavior.data'

const props = withDefaults(
  defineProps<{
    items?: AnchorItem[]
    targetItems?: AnchorItem[]
    missingTargetIds?: string[]
    controlledActive?: boolean
    activeId?: string
    activeOffset?: number
    expandTrigger?: AnchorExpandTrigger
    expanded?: boolean
    hoverExpandDelay?: number
    acceptSearch?: boolean
    controlledSearch?: boolean
    searchQuery?: string
    search?: boolean
    searchPlaceholder?: string
    clearOnCollapse?: boolean
    customMatcher?: boolean
    customSlots?: boolean
    showAnchor?: boolean
    useDocumentScroll?: boolean
    dualContainers?: boolean
    useSecondContainer?: boolean
    height?: number
    targetHeight?: number
    targetScrollMargin?: number
    placement?: AnchorPlacement
    tooltipDelay?: number
    targetFeedbackClass?: string
    targetFeedbackDuration?: number
    emptyText?: string
  }>(),
  {
    items: () => anchorItems,
    missingTargetIds: () => [],
    activeId: 'alpha',
    activeOffset: 0,
    expandTrigger: 'hover',
    expanded: false,
    hoverExpandDelay: 0,
    searchQuery: '',
    search: true,
    searchPlaceholder: 'Find a section',
    clearOnCollapse: false,
    customMatcher: false,
    customSlots: false,
    showAnchor: true,
    useDocumentScroll: false,
    dualContainers: false,
    useSecondContainer: false,
    height: 180,
    targetHeight: 120,
    targetScrollMargin: 0,
    placement: 'right',
    tooltipDelay: 0,
    targetFeedbackDuration: 500,
    emptyText: 'No sections found',
  },
)

const container = ref<HTMLElement | null>(null)
const secondContainer = ref<HTMLElement | null>(null)
const selected = ref<AnchorItem>()
const events = ref<string[]>([])
const renderedTargets = computed(() => props.targetItems ?? props.items)
const scrollContainer = computed(() => {
  if (props.useDocumentScroll) return null
  return props.useSecondContainer ? secondContainer.value : container.value
})

const matchCustomItem: AnchorSearchMatcher = (item, query) => {
  if (!query || item.meta?.custom !== true) return false
  return [
    { text: item.label, highlighted: false },
    { text: ` (${query})`, highlighted: true },
  ]
}

const searchOptions = computed(() => {
  if (!props.search) return undefined
  return {
    placeholder: props.searchPlaceholder,
    clearOnCollapse: props.clearOnCollapse,
    matcher: props.customMatcher ? matchCustomItem : undefined,
  }
})

function recordActive(value: string | undefined) {
  events.value.push(`active:${value ?? 'undefined'}`)
}

function recordExpanded(value: boolean) {
  events.value.push(`expanded:${value}`)
}

const accepted = ref(props.searchQuery)
function recordQuery(value: string) {
  if (props.acceptSearch) accepted.value = value
  events.value.push(`query:${value}`)
}
</script>

<template>
  <main>
    <button type="button" data-testid="outside">Outside</button>
    <input data-testid="outside-input" aria-label="Outside input" />
    <div class="behavior-stage">
      <div
        v-if="!useDocumentScroll"
        ref="container"
        data-testid="primary-container"
        class="target-scroll"
        tabindex="0"
        :style="{ height: `${height}px` }"
      >
        <section
          v-for="item in renderedTargets"
          :key="item.id"
          class="behavior-target"
          :data-anchor-id="missingTargetIds.includes(item.id) ? undefined : item.id"
          :style="{ height: `${targetHeight}px`, scrollMarginTop: `${targetScrollMargin}px` }"
        >
          {{ item.label }}
        </section>
      </div>

      <div
        v-if="dualContainers && !useDocumentScroll"
        ref="secondContainer"
        data-testid="secondary-container"
        class="target-scroll"
        :style="{ height: `${height}px` }"
      >
        <section
          v-for="item in renderedTargets"
          :key="item.id"
          class="behavior-target"
          :data-anchor-id="item.id"
          :style="{ height: `${targetHeight}px`, scrollMarginTop: `${targetScrollMargin}px` }"
        >
          {{ item.label }}
        </section>
      </div>

      <div v-if="useDocumentScroll" data-testid="document-targets">
        <section
          v-for="item in renderedTargets"
          :key="item.id"
          class="behavior-target"
          :data-anchor-id="missingTargetIds.includes(item.id) ? undefined : item.id"
          :style="{ height: `${targetHeight}px`, scrollMarginTop: `${targetScrollMargin}px` }"
        >
          {{ item.label }}
        </section>
      </div>

      <Anchor
        v-if="showAnchor"
        :items="items"
        :scroll-container="scrollContainer"
        :active-id="controlledActive ? activeId : undefined"
        :active-offset="activeOffset"
        :expand-trigger="expandTrigger"
        :expanded="expanded"
        :hover-expand-delay="hoverExpandDelay"
        :search-query="acceptSearch ? accepted : controlledSearch ? searchQuery : undefined"
        :search-options="searchOptions"
        :placement="placement"
        :tooltip-delay="tooltipDelay"
        :target-feedback-class="targetFeedbackClass"
        :target-feedback-duration="targetFeedbackDuration"
        :empty-text="emptyText"
        @update:active-id="recordActive"
        @update:expanded="recordExpanded"
        @update:search-query="recordQuery"
        @select="selected = $event"
      >
        <template v-if="customSlots" #item="slotProps">
          <span
            class="custom-item"
            data-testid="custom-item"
            :data-active="String(slotProps.active)"
            :data-expanded="String(slotProps.expanded)"
            :data-highlighted="String(slotProps.highlighted)"
            :data-segments="JSON.stringify(slotProps.segments)"
          >
            Custom {{ slotProps.item.label }}
          </span>
        </template>
        <template v-if="customSlots" #marker="slotProps">
          <span data-testid="custom-marker" :data-active="String(slotProps.active)">M{{ slotProps.item.id }}</span>
        </template>
        <template v-if="customSlots" #search="slotProps">
          <div>
            <input
              data-testid="custom-search"
              :value="slotProps.searchQuery"
              :placeholder="slotProps.searchOptions.placeholder"
              @input="slotProps.setSearchQuery(($event.target as HTMLInputElement).value)"
            />
            <button type="button" data-testid="custom-search-set" @click="slotProps.setSearchQuery('beta')">
              Set beta
            </button>
            <span data-testid="custom-search-state">
              {{ slotProps.searchQuery }}|{{ slotProps.searchOptions.placeholder }}
            </span>
          </div>
        </template>
        <template v-if="customSlots" #empty>
          <span data-testid="custom-empty">Custom empty result</span>
        </template>
      </Anchor>
    </div>
    <output data-testid="selected">{{ JSON.stringify(selected) }}</output>
    <output data-testid="events">{{ events.join('|') }}</output>
  </main>
</template>

<style scoped>
.behavior-stage {
  position: relative;
  width: 520px;
}

.target-scroll {
  overflow: auto;
  overscroll-behavior: contain;
}

.behavior-target {
  box-sizing: border-box;
}

.custom-item {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
