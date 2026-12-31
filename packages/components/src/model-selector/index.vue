<script setup lang="ts">
import { createCloseFocusIntent, isFocusInsideElement, observeFocusInside } from '@opentiny/tiny-robot-core/dom'
import { resolveEffectiveDirection, type Direction } from '@opentiny/tiny-robot-core/i18n'
import {
  createModelSelectorStore,
  focusTriggerInRoot,
  type ModelSelectorCoreConfig,
} from '@opentiny/tiny-robot-core/model-selector'
import { computed, nextTick, onScopeDispose, shallowRef, toRaw, useAttrs, watch, type Component } from 'vue'
import { useLocale } from '../config-provider/useLocale'
import ModelSelectorPanel from './components/ModelSelectorPanel.vue'
import ModelSelectorTrigger from './components/ModelSelectorTrigger.vue'
import { useModelSelectorFloating } from './composables/useModelSelectorFloating'
import type {
  ModelSelectorEmits,
  ModelSelectorFeatureValue,
  ModelSelectorOption,
  ModelSelectorProps,
  ModelSelectorSlots,
  ModelSelectorTriggerSlotProps,
} from './index.type'
import { useResolvedOverlayTarget, useStableId } from '../shared/composables'

defineOptions({ name: 'TrModelSelector', inheritAttrs: false })

const props = withDefaults(defineProps<ModelSelectorProps>(), {
  models: () => [],
  defaultValue: null,
  open: undefined,
  defaultOpen: false,
  closeOnSelect: true,
  disabled: false,
  searchable: false,
  variant: 'outline',
  size: 'normal',
  placement: 'bottom-start',
  offset: 8,
})

const emit = defineEmits<ModelSelectorEmits>()
defineSlots<ModelSelectorSlots>()

const locale = useLocale()
const attrs = useAttrs()
const effectiveLang = computed(() => (attrs.lang as string | null | undefined) ?? locale.domLang.value)
const effectiveDir = computed(() => {
  const explicitDir = attrs.dir as Direction | null | undefined
  return explicitDir == null ? locale.domDir.value : resolveEffectiveDirection(explicitDir, locale.locale.value)
})
const effectivePlaceholder = computed(() => props.placeholder ?? locale.t('modelSelector.placeholder'))
const effectiveSearchPlaceholder = computed(
  () => props.searchPlaceholder ?? locale.t('modelSelector.searchPlaceholder'),
)
const effectiveEmptyText = computed(() => props.emptyText ?? locale.t('modelSelector.emptyText'))

const suppliedOptionById = computed(() => {
  const map = new Map<string, ModelSelectorOption>()
  for (const item of props.models) {
    if (!map.has(item.id)) {
      map.set(item.id, item)
    }
  }
  return map
})

function resolveSuppliedOption(option: ModelSelectorOption | null | undefined): ModelSelectorOption | null {
  if (!option) {
    return null
  }
  return suppliedOptionById.value.get(option.id) ?? option
}

function buildCoreConfig(): ModelSelectorCoreConfig<Component> {
  return {
    models: props.models,
    value: props.modelValue,
    defaultValue: props.defaultValue,
    valueControlled: props.modelValue !== undefined,
    featureValues: props.featureValues,
    defaultFeatureValues: props.defaultFeatureValues,
    featureValuesControlled: props.featureValues !== undefined,
    open: props.open,
    defaultOpen: props.defaultOpen,
    openControlled: props.open !== undefined,
    closeOnSelect: props.closeOnSelect,
    disabled: props.disabled,
    searchable: props.searchable,
    placeholder: effectivePlaceholder.value,
    searchPlaceholder: effectiveSearchPlaceholder.value,
    emptyText: effectiveEmptyText.value,
    filterMethod: props.filterMethod ? wrappedFilterMethod : undefined,
    renderTriggerText: undefined,
    unwrapIcon: (icon) => toRaw(icon),
    devWarnings: import.meta.env.DEV,
    onValueChange: (value) => emit('update:modelValue', value),
    onOpenChange: (open) => emit('update:open', open),
    onChange: (current, previous) =>
      emit(
        'change',
        { modelId: current.modelId, featureValues: { ...current.featureValues } },
        { modelId: previous.modelId, featureValues: { ...previous.featureValues } },
      ),
  }
}

const store = createModelSelectorStore<Component>(buildCoreConfig())
const snapshot = shallowRef(store.getSnapshot())
const trackedQuery = shallowRef(snapshot.value.query)
const unsubscribe = store.subscribe(() => {
  const nextQuery = store.getInternalSnapshot().query
  if (trackedQuery.value !== nextQuery) {
    trackedQuery.value = nextQuery
  }
  snapshot.value = store.getSnapshot()
})

const trackedFilterCache = computed(() => {
  const filterFn = props.filterMethod
  const keyword = trackedQuery.value.trim()
  if (!filterFn || !props.searchable || !keyword) {
    return null
  }
  const results = new Map<string, boolean>()
  for (const [id, supplied] of suppliedOptionById.value) {
    results.set(id, Boolean(filterFn(keyword, supplied)))
  }
  return { keyword, results }
})

function wrappedFilterMethod(keyword: string, option: ModelSelectorOption): boolean {
  const cached = trackedFilterCache.value
  if (cached && cached.keyword === keyword && cached.results.has(option.id)) {
    return cached.results.get(option.id)!
  }
  const supplied = resolveSuppliedOption(option) ?? option
  return Boolean(props.filterMethod?.(keyword, supplied))
}

function trackModelSelectorInputs() {
  let signature = 0
  for (const model of props.models) {
    signature += 1
    void model.id
    void model.label
    void model.description
    void model.group
    void model.icon
    void model.disabled
    if (model.features) {
      for (const field of model.features) {
        signature += 1
        void field.key
        void field.label
        void field.type
        void field.disabled
        void field.defaultValue
        if (field.type === 'select') {
          for (const option of field.options) {
            signature += 1
            void option.value
            void option.label
            void option.disabled
          }
        }
      }
    }
  }
  if (props.featureValues) {
    for (const key of Object.keys(props.featureValues)) {
      signature += 1
      void props.featureValues[key]
    }
  }
  return [props.models, props.featureValues, signature] as const
}

watch(
  () => [
    props.modelValue,
    props.open,
    props.disabled,
    props.searchable,
    effectivePlaceholder.value,
    effectiveSearchPlaceholder.value,
    effectiveEmptyText.value,
    props.closeOnSelect,
    props.filterMethod,
    props.renderTriggerText,
  ],
  () => {
    store.syncConfig(buildCoreConfig())
    snapshot.value = store.getSnapshot()
  },
)

watch(trackModelSelectorInputs, () => {
  store.syncConfig(buildCoreConfig(), { force: true })
  snapshot.value = store.getSnapshot()
})

watch(trackedFilterCache, (next, prev) => {
  if (!props.filterMethod || !props.searchable) {
    return
  }
  // Only force store re-sync when external reactive dependencies inside filterMethod changed for the same keyword.
  if (next && prev && next.keyword === prev.keyword) {
    store.syncConfig(buildCoreConfig(), { force: true })
    snapshot.value = store.getSnapshot()
  }
})

const idPrefix = `tr-model-selector-${useStableId()}`
const listboxId = `${idPrefix}-listbox`
const referenceEl = shallowRef<HTMLElement | null>(null)
const floatingEl = shallowRef<HTMLElement | null>(null)
const closeFocusIntent = createCloseFocusIntent()
const teleportTarget = useResolvedOverlayTarget(
  referenceEl,
  () => props.appendTo,
  () => snapshot.value.isOpen,
)
watch(
  [floatingEl, teleportTarget],
  ([el], _previous, onCleanup) => {
    if (!el) return
    // Teleport may move the same DOM node to a new root (or ownerDocument).
    // Rebind once the DOM move has completed so the observer tracks its actual ancestry.
    const stop = observeFocusInside(
      el,
      el.ownerDocument,
      (inside) => {
        if (inside) closeFocusIntent.clear()
      },
      {
        onExternalFocus: () => closeFocusIntent.clear(),
        externalDocs: [referenceEl.value?.ownerDocument],
      },
    )
    onCleanup(stop)
  },
  { flush: 'post' },
)

const triggerText = computed(() => {
  const current = snapshot.value.currentOption
  if (!current || !props.renderTriggerText) {
    return snapshot.value.triggerLabel
  }
  const supplied = resolveSuppliedOption(current.raw) ?? current.raw
  return (
    props.renderTriggerText({ model: supplied, featureValues: snapshot.value.currentValues }) ||
    snapshot.value.triggerLabel
  )
})

const triggerSlotProps = computed<ModelSelectorTriggerSlotProps>(() => ({
  option: resolveSuppliedOption(snapshot.value.currentOption?.raw),
  label: snapshot.value.triggerLabel,
  open: snapshot.value.isOpen,
  featureValues: snapshot.value.currentValues,
  text: triggerText.value,
}))

const panelSlotContext = computed(() => ({
  option: resolveSuppliedOption(snapshot.value.currentOption?.raw),
  close: closeFromSlot,
}))

function requestOpen() {
  store.requestOpen()
}

function requestClose(restoreFocus: boolean) {
  closeFocusIntent.requestClose(snapshot.value.isOpen, restoreFocus, () => store.requestClose())
}

function handleUpdateQuery(query: string) {
  trackedQuery.value = query
  store.setQuery(query)
}

function handleTriggerClick() {
  if (snapshot.value.isOpen) {
    requestClose(false)
  } else {
    requestOpen()
  }
}

function handleTriggerEnter() {
  requestOpen()
}

function handleSelectOption(option: ModelSelectorOption) {
  const result = store.selectOption(option.id)

  if (result.shouldClose) {
    requestClose(true)
  }
}

function handleSelectHighlighted() {
  const result = store.selectHighlightedOption()

  if (result.shouldClose) {
    requestClose(true)
  }
}

function setFeatureValue(key: string, value: ModelSelectorFeatureValue) {
  store.setFeatureValue(key, value)
}

function closeFromSlot() {
  requestClose(true)
}

const { isPositioned } = useModelSelectorFloating({
  referenceEl,
  floatingEl,
  open: () => snapshot.value.isOpen,
  placement: () => props.placement,
  offset: () => props.offset,
  teleportTarget: () => teleportTarget.value,
  onOutsidePointerDown: () => requestClose(false),
})

watch(
  () => snapshot.value.isOpen,
  async (open, previous) => {
    if (!open) {
      if (previous) {
        const shouldRestoreFocus = closeFocusIntent.consume(isFocusInsideElement(floatingEl.value))

        if (shouldRestoreFocus) {
          await nextTick()
          focusTriggerInRoot(referenceEl.value)
        }
      }
      return
    }
    if (!previous) {
      closeFocusIntent.clear()
    }
  },
  { immediate: true },
)

onScopeDispose(() => {
  unsubscribe()
})
</script>

<template>
  <div
    v-bind="attrs"
    class="tr-model-selector"
    :class="[`tr-model-selector--${variant}`, `tr-model-selector--${size}`]"
    :lang="effectiveLang"
    :dir="effectiveDir"
  >
    <span ref="referenceEl" class="tr-model-selector__anchor">
      <ModelSelectorTrigger
        :open="snapshot.isOpen"
        :disabled="disabled"
        :text="triggerText"
        :icon="snapshot.currentOption?.icon"
        :controls-id="listboxId"
        :variant="variant"
        :size="size"
        @click="handleTriggerClick"
        @enter="handleTriggerEnter"
      >
        <template v-if="$slots.trigger" #default>
          <slot name="trigger" v-bind="triggerSlotProps" />
        </template>
      </ModelSelectorTrigger>
    </span>

    <Teleport v-if="teleportTarget" :to="teleportTarget">
      <div
        v-if="snapshot.isOpen"
        ref="floatingEl"
        class="tr-model-selector__dropdown-wrapper"
        :class="{ 'is-positioned': isPositioned }"
        :lang="effectiveLang"
        :dir="effectiveDir"
      >
        <div class="tr-model-selector__dropdown-surface">
          <ModelSelectorPanel
            :groups="snapshot.groups"
            :is-empty="snapshot.isEmpty"
            :query="snapshot.query"
            :highlighted-key="snapshot.highlightedKey"
            :highlighted-option="snapshot.highlightedOption"
            :selected-value="snapshot.selectedValue"
            :searchable="searchable"
            :is-positioned="isPositioned"
            :listbox-id="listboxId"
            :option-id-prefix="idPrefix"
            :placeholder="effectivePlaceholder"
            :search-placeholder="effectiveSearchPlaceholder"
            :empty-text="effectiveEmptyText"
            :fields-disabled="Boolean(snapshot.currentOption?.disabled)"
            :fields="snapshot.currentFields"
            :values="snapshot.currentValues"
            :size="size"
            :panel-class="panelClass"
            :slot-context="panelSlotContext"
            @select="handleSelectOption"
            @select-highlighted="handleSelectHighlighted"
            @set-feature-value="setFeatureValue"
            @update-query="handleUpdateQuery"
            @set-highlighted-key="store.setHighlightedKey"
            @move-highlight="store.moveHighlight"
            @highlight-boundary="store.highlightBoundary"
            @close="requestClose"
          >
            <template v-if="$slots.header" #header="slotProps">
              <slot name="header" v-bind="slotProps" />
            </template>
            <template v-if="$slots.item" #item="slotProps">
              <slot
                name="item"
                v-bind="{ ...slotProps, option: resolveSuppliedOption(slotProps.option) ?? slotProps.option }"
              />
            </template>
            <template v-if="$slots.empty" #empty="slotProps">
              <slot name="empty" v-bind="slotProps" />
            </template>
            <template v-if="$slots.footer" #footer="slotProps">
              <slot name="footer" v-bind="slotProps" />
            </template>
          </ModelSelectorPanel>
        </div>
      </div>
    </Teleport>
  </div>
</template>
