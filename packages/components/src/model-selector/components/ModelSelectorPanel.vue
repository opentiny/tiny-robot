<script setup lang="ts">
import {
  handleListboxKeydown,
  handlePanelKeydown,
  handleSearchKeydown,
  observePanelMinWidth,
  scrollOptionIntoView,
} from '@opentiny/tiny-robot-core/model-selector'
import { IconNoData, IconSearch } from '@opentiny/tiny-robot-svgs'
import { computed, nextTick, onBeforeUnmount, onMounted, shallowRef, watch, type VNode } from 'vue'
import type {
  ModelSelectorEmptySlotProps,
  ModelSelectorFeatureValue,
  ModelSelectorFeatureValues,
  ModelSelectorField,
  ModelSelectorFooterSlotProps,
  ModelSelectorItemSlotProps,
  ModelSelectorOption,
  ModelSelectorPanelClass,
  ModelSelectorSize,
  ModelSelectorSlotProps,
} from '../index.type'
import type { ModelSelectorOptionGroup, NormalizedModelSelectorOption } from '../internal.type'
import ModelSelectorFields from './ModelSelectorFields.vue'
import ModelSelectorGroup from './ModelSelectorGroup.vue'

defineOptions({ name: 'TrModelSelectorPanel' })

type ModelSelectorPanelSlotContext = Pick<ModelSelectorSlotProps, 'option' | 'close'>

const props = defineProps<{
  groups: readonly ModelSelectorOptionGroup[]
  isEmpty: boolean
  query: string
  highlightedKey: string | null
  highlightedOption: NormalizedModelSelectorOption | null
  selectedValue: string | null
  searchable: boolean
  isPositioned: boolean
  listboxId: string
  optionIdPrefix: string
  placeholder: string
  searchPlaceholder: string
  emptyText: string
  fieldsDisabled: boolean
  fields: readonly ModelSelectorField[]
  values: ModelSelectorFeatureValues
  size: ModelSelectorSize
  panelClass?: ModelSelectorPanelClass
  slotContext: ModelSelectorPanelSlotContext
}>()

const emit = defineEmits<{
  select: [option: ModelSelectorOption]
  'select-highlighted': []
  'set-feature-value': [key: string, value: ModelSelectorFeatureValue]
  'update-query': [query: string]
  'set-highlighted-key': [key: string | null]
  'move-highlight': [step: 1 | -1]
  'highlight-boundary': [boundary: 'first' | 'last']
  close: [restoreFocus: boolean]
}>()

defineSlots<{
  item?: (props: ModelSelectorItemSlotProps) => VNode | VNode[]
  empty?: (props: ModelSelectorEmptySlotProps) => VNode | VNode[]
  header?: (props: ModelSelectorSlotProps) => VNode | VNode[]
  footer?: (props: ModelSelectorFooterSlotProps) => VNode | VNode[]
}>()

const searchInputEl = shallowRef<HTMLInputElement | null>(null)
const listboxEl = shallowRef<HTMLElement | null>(null)
const panelEl = shallowRef<HTMLElement | null>(null)
const openMinWidth = shallowRef<number | null>(null)
let stopObservingMinWidth: (() => void) | undefined
let skipScrollForKey: string | null = null
let hasInitialFocused = false

const panelStyle = computed(() =>
  openMinWidth.value === null
    ? undefined
    : ({ '--tr-model-selector-open-min-width': `${openMinWidth.value}px` } as Record<string, string>),
)

const activeDescendantId = computed(() => {
  const option = props.highlightedOption
  return option ? `${props.optionIdPrefix}-option-${option.index}` : undefined
})

const headerSlotProps = computed<ModelSelectorSlotProps>(() => ({
  ...props.slotContext,
  query: props.query,
}))

const footerSlotProps = computed<ModelSelectorFooterSlotProps>(() => ({
  ...headerSlotProps.value,
  values: props.values,
  disabled: props.fieldsDisabled,
  setFeatureValue: (key, value) => emit('set-feature-value', key, value),
}))

function handleInput(event: Event) {
  emit('update-query', (event.target as HTMLInputElement).value)
}

function focusPrimaryTarget() {
  const focusTarget = props.searchable ? searchInputEl.value : listboxEl.value
  focusTarget?.focus({ preventScroll: true })
}

async function focusPrimary() {
  await nextTick()

  const ownerWindow = searchInputEl.value?.ownerDocument.defaultView ?? listboxEl.value?.ownerDocument.defaultView

  if (!ownerWindow || typeof ownerWindow.requestAnimationFrame !== 'function') {
    focusPrimaryTarget()
    return
  }

  ownerWindow.requestAnimationFrame(() => {
    focusPrimaryTarget()
  })
}

function selectHighlightedOption() {
  emit('select-highlighted')
}

function onSearchKeydown(event: KeyboardEvent) {
  handleSearchKeydown(event, {
    onMoveHighlight: (step) => emit('move-highlight', step),
    onSelectHighlighted: selectHighlightedOption,
    onClose: () => emit('close', true),
  })
}

function onListboxKeydown(event: KeyboardEvent) {
  handleListboxKeydown(event, {
    onMoveHighlight: (step) => emit('move-highlight', step),
    onHighlightBoundary: (boundary) => emit('highlight-boundary', boundary),
    onSelectHighlighted: selectHighlightedOption,
  })
}

function onPanelKeydown(event: KeyboardEvent) {
  handlePanelKeydown(event, {
    onClose: () => emit('close', true),
  })
}

function handleOptionHover(key: string) {
  if (key !== props.highlightedKey) {
    skipScrollForKey = key
    emit('set-highlighted-key', key)
  }
}

watch(
  () => props.highlightedKey,
  async (key) => {
    if (!key) {
      skipScrollForKey = null
      return
    }
    if (skipScrollForKey === key) {
      skipScrollForKey = null
      return
    }
    skipScrollForKey = null
    await nextTick()
    scrollOptionIntoView(listboxEl.value, key)
  },
)

onMounted(() => {
  if (panelEl.value) {
    stopObservingMinWidth = observePanelMinWidth(panelEl.value, (width) => {
      openMinWidth.value = width
    })
  }
})

onBeforeUnmount(() => {
  stopObservingMinWidth?.()
})

watch(
  () => props.isPositioned,
  async (positioned) => {
    if (positioned && !hasInitialFocused) {
      hasInitialFocused = true
      await focusPrimary()
    }
  },
  { immediate: true },
)

watch(
  () => props.searchable,
  async () => {
    if (props.isPositioned) {
      await focusPrimary()
    }
  },
)
</script>

<template>
  <div
    ref="panelEl"
    class="tr-model-selector__panel"
    :class="[`tr-model-selector__panel--${size}`, panelClass]"
    :style="panelStyle"
    @keydown="onPanelKeydown"
  >
    <div v-if="$slots.header" class="tr-model-selector__header">
      <slot name="header" v-bind="headerSlotProps" />
    </div>

    <div v-if="searchable" class="tr-model-selector__search">
      <IconSearch class="tr-model-selector__search-icon" aria-hidden="true" focusable="false" />
      <input
        ref="searchInputEl"
        type="text"
        class="tr-model-selector__search-input"
        data-model-selector-search-input
        role="combobox"
        :value="query"
        :placeholder="searchPlaceholder"
        :aria-label="searchPlaceholder"
        :aria-controls="listboxId"
        :aria-activedescendant="activeDescendantId"
        aria-autocomplete="list"
        aria-expanded="true"
        aria-haspopup="listbox"
        autocomplete="off"
        :spellcheck="false"
        @input="handleInput"
        @keydown="onSearchKeydown"
      />
    </div>

    <div v-if="isEmpty" class="tr-model-selector__empty" role="status" aria-live="polite">
      <slot name="empty" :query="query">
        <IconNoData class="tr-model-selector__empty-icon" aria-hidden="true" focusable="false" />
        <span>{{ emptyText }}</span>
      </slot>
    </div>

    <div
      :id="listboxId"
      ref="listboxEl"
      class="tr-model-selector__content"
      :class="{ 'is-empty': isEmpty }"
      role="listbox"
      tabindex="-1"
      :aria-label="placeholder"
      :aria-activedescendant="searchable ? undefined : activeDescendantId"
      @keydown="onListboxKeydown"
    >
      <ModelSelectorGroup
        v-for="group in groups"
        :key="group.key"
        :group="group"
        :selected-value="selectedValue"
        :highlighted-key="highlightedKey"
        :option-id-prefix="optionIdPrefix"
        @hover="handleOptionHover"
        @select="$emit('select', $event)"
      >
        <template v-if="$slots.item" #item="slotProps">
          <slot name="item" v-bind="slotProps" />
        </template>
      </ModelSelectorGroup>
    </div>

    <div v-if="$slots.footer || fields.length > 0" class="tr-model-selector__footer">
      <slot name="footer" v-bind="footerSlotProps">
        <ModelSelectorFields
          :fields="fields"
          :values="values"
          :disabled="fieldsDisabled"
          @change="(key, value) => $emit('set-feature-value', key, value)"
        />
      </slot>
    </div>
  </div>
</template>
