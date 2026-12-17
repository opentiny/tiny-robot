<script setup lang="ts">
import { isFocusInsideElement, observeLayoutMode, resolveOverlayTarget } from '@opentiny/tiny-robot-core/dom'
import {
  createModelSelectorStore,
  focusTriggerInRoot,
  type ModelSelectorCoreConfig,
} from '@opentiny/tiny-robot-core/model-selector'
import {
  computed,
  getCurrentInstance,
  nextTick,
  onMounted,
  onScopeDispose,
  shallowRef,
  toRaw,
  watch,
  type Component,
} from 'vue'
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
import { useStableId } from '../shared/composables'

defineOptions({ name: 'TrModelSelector' })

const props = withDefaults(defineProps<ModelSelectorProps>(), {
  models: () => [],
  defaultValue: null,
  open: undefined,
  defaultOpen: false,
  closeOnSelect: true,
  disabled: false,
  searchable: false,
  placeholder: '选择模型',
  searchPlaceholder: '搜索模型',
  emptyText: '暂无可用模型',
  variant: 'outline',
  size: 'normal',
  placement: 'bottom-start',
  offset: 8,
})

const emit = defineEmits<ModelSelectorEmits>()
defineSlots<ModelSelectorSlots>()

const instance = getCurrentInstance()
const hasVNodeProp = (...names: string[]) => {
  const vnodeProps = instance?.vnode.props ?? {}
  return names.some((name) => Object.prototype.hasOwnProperty.call(vnodeProps, name))
}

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
    valueControlled: hasVNodeProp('modelValue', 'model-value'),
    featureValues: props.featureValues,
    defaultFeatureValues: props.defaultFeatureValues,
    featureValuesControlled: hasVNodeProp('featureValues', 'feature-values'),
    open: props.open,
    defaultOpen: props.defaultOpen,
    openControlled: hasVNodeProp('open'),
    closeOnSelect: props.closeOnSelect,
    disabled: props.disabled,
    searchable: props.searchable,
    placeholder: props.placeholder,
    searchPlaceholder: props.searchPlaceholder,
    emptyText: props.emptyText,
    filterMethod: props.filterMethod ? wrappedFilterMethod : undefined,
    renderTriggerText: undefined,
    unwrapIcon: (icon) => toRaw(icon),
    devWarnings: import.meta.env.DEV,
    onValueChange: (value) => emit('update:modelValue', value),
    onOpenChange: (open) => emit('update:open', open),
    onChange: (current, previous) => emit('change', current, previous),
  }
}

const store = createModelSelectorStore<Component>(buildCoreConfig())
const snapshot = shallowRef(store.getSnapshot())
const trackedQuery = shallowRef(snapshot.value.query)
const unsubscribe = store.subscribe(() => {
  const next = store.getSnapshot()
  snapshot.value = next
  if (trackedQuery.value !== next.query) {
    trackedQuery.value = next.query
  }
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

watch(
  () => [
    props.modelValue,
    props.open,
    props.disabled,
    props.searchable,
    props.placeholder,
    props.searchPlaceholder,
    props.emptyText,
    props.closeOnSelect,
    props.filterMethod,
    props.renderTriggerText,
  ],
  () => {
    store.syncConfig(buildCoreConfig())
    snapshot.value = store.getSnapshot()
  },
)

watch(
  () => [props.models, props.featureValues],
  () => {
    store.syncConfig(buildCoreConfig(), { force: true })
    snapshot.value = store.getSnapshot()
  },
  { deep: true },
)

watch(trackedFilterCache, () => {
  if (!props.filterMethod || !props.searchable) {
    return
  }
  store.syncConfig(buildCoreConfig(), { force: true })
  snapshot.value = store.getSnapshot()
})

const idPrefix = `tr-model-selector-${useStableId()}`
const listboxId = `${idPrefix}-listbox`
const referenceEl = shallowRef<HTMLElement | null>(null)
const floatingEl = shallowRef<HTMLElement | null>(null)
const isTeleportReady = shallowRef(false)
const pendingFocusRestore = shallowRef<boolean | null>(null)
const layoutModeRevision = shallowRef(0)
let stopObservingLayoutMode: (() => void) | null = null
let pendingResetTimer: number | null = null
let pendingResetWindow: Window | null = null

function clearPendingResetTimer() {
  if (pendingResetTimer !== null) {
    pendingResetWindow?.clearTimeout(pendingResetTimer)
    pendingResetTimer = null
    pendingResetWindow = null
  }
}

const teleportTarget = computed(() => {
  void layoutModeRevision.value
  if (!isTeleportReady.value) {
    return null
  }
  return resolveOverlayTarget(referenceEl.value, {
    requestedTarget: props.appendTo,
  })
})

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
  if (!snapshot.value.isOpen) {
    return
  }

  if (pendingFocusRestore.value !== null) {
    return
  }

  pendingFocusRestore.value = restoreFocus
  let didRequestClose = false
  try {
    didRequestClose = store.requestClose()
  } catch (error) {
    if (store.getSnapshot().isOpen) {
      pendingFocusRestore.value = null
    }
    throw error
  }

  if (!didRequestClose) {
    pendingFocusRestore.value = null
    return
  }

  const resetRejectedRequest = () => {
    pendingResetTimer = null
    if (snapshot.value.isOpen && pendingFocusRestore.value === restoreFocus) {
      pendingFocusRestore.value = null
    }
  }
  const ownerWindow = referenceEl.value?.ownerDocument.defaultView

  clearPendingResetTimer()
  if (ownerWindow) {
    pendingResetWindow = ownerWindow
    pendingResetTimer = ownerWindow.setTimeout(resetRejectedRequest, 0)
  } else {
    void nextTick().then(resetRejectedRequest)
  }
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
      clearPendingResetTimer()
      if (previous) {
        const shouldRestoreFocus =
          pendingFocusRestore.value ?? isFocusInsideElement(floatingEl.value, referenceEl.value?.ownerDocument)
        pendingFocusRestore.value = null

        if (shouldRestoreFocus) {
          await nextTick()
          focusTriggerInRoot(referenceEl.value)
        }
      }
      return
    }
  },
  { immediate: true },
)

onMounted(() => {
  if (referenceEl.value) {
    stopObservingLayoutMode = observeLayoutMode(referenceEl.value, () => {
      layoutModeRevision.value += 1
    })
  }

  isTeleportReady.value = true
})

onScopeDispose(() => {
  clearPendingResetTimer()
  unsubscribe()
  stopObservingLayoutMode?.()
})
</script>

<template>
  <div class="tr-model-selector" :class="[`tr-model-selector--${variant}`, `tr-model-selector--${size}`]">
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
            :listbox-id="listboxId"
            :option-id-prefix="idPrefix"
            :placeholder="placeholder"
            :search-placeholder="searchPlaceholder"
            :empty-text="emptyText"
            :fields-disabled="Boolean(snapshot.currentOption?.disabled)"
            :fields="snapshot.currentFields"
            :values="snapshot.currentValues"
            :size="size"
            :panel-class="panelClass"
            :slot-context="panelSlotContext"
            @select="handleSelectOption"
            @select-highlighted="handleSelectHighlighted"
            @set-feature-value="setFeatureValue"
            @update-query="store.setQuery"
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
