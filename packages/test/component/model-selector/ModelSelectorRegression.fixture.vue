<script setup lang="ts">
import { shallowRef } from 'vue'
import {
  TrModelSelector,
  normalizeModelFields,
  type ModelSelectorOption,
  type ModelSelectorSnapshot,
} from '@opentiny/tiny-robot'
import { IconDeepseek } from '@opentiny/tiny-robot-svgs'

const models: readonly ModelSelectorOption[] = [
  {
    id: 'alpha',
    label: 'Alpha model',
    description: 'Fast multimodal model',
    group: 'Team Alpha',
    icon: IconDeepseek,
  },
  {
    id: 'beta',
    label: 'Beta model',
    description: 'Only custom filter finds this',
    group: 'Team Beta',
    icon: 'https://example.com/model.svg',
  },
  { id: 'locked', label: 'Locked model', description: 'Unavailable model', group: 'Team Beta', disabled: true },
]
const shortModels: readonly ModelSelectorOption[] = [
  { id: 'short-a', label: 'A' },
  { id: 'short-b', label: 'B' },
]
const wideModels: readonly ModelSelectorOption[] = [
  { id: 'wide-a', label: 'A model name intentionally wider than the initial panel' },
  { id: 'wide-b', label: 'Another wide model name' },
]
const dynamicModels = shallowRef<readonly ModelSelectorOption[]>(shortModels)
const asyncModels = shallowRef<readonly ModelSelectorOption[]>([])
const controlledValue = shallowRef<string | null>('alpha')
const controlledOpen = shallowRef(false)
const controlledEvents = shallowRef<string[]>([])
const rejectedEvents = shallowRef<string[]>([])
const defaultOpenEvents = shallowRef<boolean[]>([])
const showDefaultOpen = shallowRef(false)
const selectionEvents = shallowRef<string[]>([])
const mutableBoundaryLog = shallowRef<string[]>([])
const normalizedFieldLabels = (() => {
  const fields = normalizeModelFields([
    { key: 'search', label: 'Search', type: 'switch' },
    { key: 'effort', label: 'Effort', type: 'select', options: [{ value: 'high', label: 'High' }] },
  ])
  fields[0].label = 'Localized Search'
  if (fields[1].type === 'select') {
    fields[1].options[0].label = 'Localized High'
  }
  return `${fields[0].label}|${fields[1].type === 'select' ? fields[1].options[0].label : ''}`
})()

function handleMutableChange(current: ModelSelectorSnapshot, previous: ModelSelectorSnapshot) {
  mutableBoundaryLog.value = [...mutableBoundaryLog.value, `${previous.modelId}->${current.modelId}`]
  // Mutate both emitted payloads in-place to verify Vue boundary writability does not corrupt internal state
  current.modelId = 'mutated-current'
  previous.modelId = 'mutated-previous'
}
const rapidOpen = shallowRef(false)
const reactiveLocale = shallowRef<'en' | 'zh'>('en')
const reactiveAllowedIds = shallowRef<readonly string[]>(['alpha'])
const mountDynamicHost = shallowRef(false)
const optionalModelValue = shallowRef<string | undefined>(undefined)
const optionalOpen = shallowRef<boolean | undefined>(undefined)

function reactiveTriggerText({ model }: { model: ModelSelectorOption }) {
  return `${reactiveLocale.value}:${model.label}`
}

function reactiveCatalogFilter(query: string, option: ModelSelectorOption) {
  return reactiveAllowedIds.value.includes(option.id) && option.label.toLowerCase().includes(query.trim().toLowerCase())
}

function toggleReactiveLocale() {
  reactiveLocale.value = reactiveLocale.value === 'en' ? 'zh' : 'en'
}

function expandReactiveCatalog() {
  reactiveAllowedIds.value = ['alpha', 'beta']
}

function loadModels() {
  asyncModels.value = models
}

function loadWideModels() {
  dynamicModels.value = wideModels
}

function rejectModelUpdate(value: string | null) {
  rejectedEvents.value = [...rejectedEvents.value, `model:${value}`]
}

function rejectOpenUpdate(value: boolean) {
  rejectedEvents.value = [...rejectedEvents.value, `open:${value}`]
}

function recordDefaultOpenUpdate(value: boolean) {
  defaultOpenEvents.value = [...defaultOpenEvents.value, value]
}

function customFilter(query: string, option: ModelSelectorOption) {
  return option.id.includes(query.trim().toLowerCase())
}

function setRapidOpen() {
  rapidOpen.value = true
  rapidOpen.value = false
}
</script>

<template>
  <main>
    <button data-testid="load-models" type="button" @click="loadModels">Load models</button>
    <TrModelSelector data-testid="async-selector" :models="asyncModels" placeholder="Choose model" />

    <button data-testid="toggle-controlled-open" type="button" @click="controlledOpen = !controlledOpen">
      Toggle controlled panel
    </button>
    <output data-testid="controlled-state">{{ controlledValue }}:{{ controlledOpen }}</output>
    <TrModelSelector
      data-testid="controlled-selector"
      :models="models"
      :model-value="controlledValue"
      :open="controlledOpen"
      @update:model-value="
        (value) => {
          controlledEvents = [...controlledEvents, `model:${value}`]
          controlledValue = value
        }
      "
      @update:open="
        (value) => {
          controlledEvents = [...controlledEvents, `open:${value}`]
          controlledOpen = value
        }
      "
    />
    <output data-testid="controlled-events">{{ JSON.stringify(controlledEvents) }}</output>

    <TrModelSelector
      data-testid="rejected-selector"
      :models="models"
      model-value="alpha"
      :open="false"
      @update:model-value="rejectModelUpdate"
      @update:open="rejectOpenUpdate"
    />
    <output data-testid="rejected-events">{{ JSON.stringify(rejectedEvents) }}</output>

    <button data-testid="show-default-open" type="button" @click="showDefaultOpen = true">
      Show default-open selector
    </button>
    <TrModelSelector
      v-if="showDefaultOpen"
      data-testid="default-open-selector"
      :models="models"
      default-open
      searchable
      search-placeholder="Search models"
      @update:open="recordDefaultOpenUpdate"
    />
    <output data-testid="default-open-events">{{ JSON.stringify(defaultOpenEvents) }}</output>

    <TrModelSelector
      data-testid="search-selector"
      :models="models"
      default-value="alpha"
      searchable
      search-placeholder="Search models"
    />
    <TrModelSelector
      data-testid="custom-filter-selector"
      :models="models"
      default-value="alpha"
      searchable
      search-placeholder="Filter by id"
      :filter-method="customFilter"
    />
    <TrModelSelector data-testid="aria-selector" :models="models" default-value="alpha" searchable />

    <button data-testid="outside-action" type="button">Outside</button>
    <TrModelSelector data-testid="primary-selector" :models="models" default-value="alpha" />
    <TrModelSelector
      data-testid="secondary-selector"
      :models="models"
      default-value="beta"
      @change="selectionEvents.push($event.modelId ?? '')"
    />
    <output data-testid="selection-events">{{ JSON.stringify(selectionEvents) }}</output>
    <TrModelSelector data-testid="invalid-append-selector" :models="models" append-to="[" />

    <button data-testid="rapid-open-close" type="button" @click="setRapidOpen">Rapid open and close</button>
    <TrModelSelector data-testid="rapid-selector" :models="models" :open="rapidOpen" />

    <TrModelSelector data-testid="short-selector" :models="shortModels" default-value="short-a" />
    <TrModelSelector data-testid="short-search-selector" :models="shortModels" searchable />
    <TrModelSelector data-testid="short-small-selector" :models="shortModels" size="small" />
    <TrModelSelector data-testid="short-normal-selector" :models="shortModels" size="normal" />
    <TrModelSelector data-testid="short-large-selector" :models="shortModels" size="large" />
    <TrModelSelector data-testid="custom-panel-selector" :models="models" panel-class="regression-panel" />
    <TrModelSelector data-testid="disabled-selector" :models="models" disabled />
    <TrModelSelector data-testid="dynamic-width-selector" :models="dynamicModels" default-value="short-a">
      <template #header>
        <button data-testid="load-wide-models" type="button" @click="loadWideModels">Load wide models</button>
      </template>
    </TrModelSelector>

    <button data-testid="toggle-reactive-locale" type="button" @click="toggleReactiveLocale">Toggle locale</button>
    <button data-testid="expand-reactive-catalog" type="button" @click="expandReactiveCatalog">
      Expand reactive catalog
    </button>
    <TrModelSelector
      data-testid="reactive-callback-selector"
      :models="models"
      default-value="alpha"
      searchable
      search-placeholder="Reactive filter"
      :render-trigger-text="reactiveTriggerText"
      :filter-method="reactiveCatalogFilter"
    />

    <button data-testid="mount-dynamic-host" type="button" @click="mountDynamicHost = true">Mount dynamic host</button>
    <TrModelSelector
      data-testid="dynamic-append-selector"
      :models="models"
      default-value="alpha"
      :append-to="mountDynamicHost ? '#vue-dynamic-append-host' : undefined"
    />
    <div v-if="mountDynamicHost" id="vue-dynamic-append-host" data-testid="vue-dynamic-append-host" />

    <TrModelSelector
      data-testid="undefined-bound-selector"
      :models="models"
      :model-value="optionalModelValue"
      :open="optionalOpen"
      default-value="alpha"
    />

    <output data-testid="mutable-fields-result">{{ normalizedFieldLabels }}</output>
    <TrModelSelector
      data-testid="mutable-change-selector"
      :models="models"
      default-value="alpha"
      :close-on-select="false"
      @change="handleMutableChange"
    />
    <output data-testid="mutable-change-log">{{ JSON.stringify(mutableBoundaryLog) }}</output>
  </main>
</template>
