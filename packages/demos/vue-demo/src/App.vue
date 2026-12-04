<script setup lang="ts">
import { shallowRef } from 'vue'
import { TrModelSelector, type ModelSelectorOption, type ModelSelectorSnapshot } from '@opentiny/tiny-robot'
import { IconDeepseek } from '@opentiny/tiny-robot-svgs'

const colorMode = shallowRef<'light' | 'dark'>('light')

const SVG_DATA_URL =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" fill="#1476ff"/></svg>',
  )

const models: readonly ModelSelectorOption[] = [
  {
    id: 'alpha',
    label: 'Alpha model',
    description: 'Fast multimodal model',
    group: 'Team Alpha',
    icon: IconDeepseek,
    features: [
      {
        key: 'mode',
        label: '模式',
        type: 'select',
        defaultValue: 'off',
        options: [
          { value: 'off', label: '关闭' },
          { value: 'high', label: '高' },
        ],
      },
      { key: 'search', label: '搜索', type: 'switch' },
    ],
  },
  { id: 'locked', label: 'Locked model', description: 'Unavailable model', group: 'Team Alpha', disabled: true },
  {
    id: 'beta',
    label: 'Beta model',
    description: 'Only custom filter finds this',
    group: 'Team Beta',
    icon: SVG_DATA_URL,
  },
]

const shortModels: readonly ModelSelectorOption[] = [
  { id: 'short-a', label: 'A' },
  { id: 'short-b', label: 'B' },
]

const wideModels: readonly ModelSelectorOption[] = [
  { id: 'wide-a', label: 'A model name intentionally wider than the initial panel' },
  { id: 'wide-b', label: 'Another wide model name' },
]

const basicEvents = shallowRef<string[]>([])
const controlledValue = shallowRef<string | null>('alpha')
const controlledOpen = shallowRef(false)
const controlledEvents = shallowRef<string[]>([])
const rejectedEvents = shallowRef<string[]>([])
const slotsSelected = shallowRef<string | null>('alpha')
const slotsEvents = shallowRef<string[]>([])
const keyboardSelected = shallowRef<string | null>('alpha')
const keyboardEvents = shallowRef<string[]>([])
const dynamicModels = shallowRef<readonly ModelSelectorOption[]>(shortModels)
const floatingValue = shallowRef<string | null>('alpha')

function toggleTheme() {
  colorMode.value = colorMode.value === 'light' ? 'dark' : 'light'
  document.documentElement.setAttribute('data-tr-color-mode', colorMode.value)
}

function recordChange(target: typeof basicEvents, current: ModelSelectorSnapshot, previous: ModelSelectorSnapshot) {
  if (current.modelId !== previous.modelId) {
    target.value = [...target.value, `model:${current.modelId}`]
    return
  }
  for (const [key, value] of Object.entries(current.featureValues)) {
    if (value !== previous.featureValues[key]) {
      target.value = [...target.value, `field:${key}=${String(value)}`]
    }
  }
}

function recordBasicChange(current: ModelSelectorSnapshot, previous: ModelSelectorSnapshot) {
  recordChange(basicEvents, current, previous)
}

function recordSlotsChange(current: ModelSelectorSnapshot, previous: ModelSelectorSnapshot) {
  recordChange(slotsEvents, current, previous)
}

function recordKeyboardChange(current: ModelSelectorSnapshot, previous: ModelSelectorSnapshot) {
  recordChange(keyboardEvents, current, previous)
}

function customFilter(query: string, option: ModelSelectorOption) {
  return option.id.includes(query.trim().toLowerCase())
}
</script>

<template>
  <main class="demo-page" data-framework="vue" :data-tr-color-mode="colorMode">
    <header class="demo-header">
      <h1>
        TinyRobot ModelSelector
        <span class="demo-badge" data-testid="framework-badge">Vue 3</span>
      </h1>
      <button type="button" data-testid="toggle-theme" @click="toggleTheme">Theme: {{ colorMode }}</button>
    </header>

    <section class="demo-card">
      <h2>1. Basic + Grouped + Search + Feature Fields</h2>
      <div class="demo-row">
        <TrModelSelector
          data-testid="basic-selector"
          :models="models"
          default-value="alpha"
          searchable
          placeholder="Choose model"
          search-placeholder="Search models"
          :close-on-select="false"
          @change="recordBasicChange"
        />
        <output class="demo-output" data-testid="basic-events">{{ JSON.stringify(basicEvents) }}</output>
      </div>
    </section>

    <section class="demo-card">
      <h2>2. Controlled Mode & Rejected Controlled Updates</h2>
      <div class="demo-row">
        <button type="button" data-testid="toggle-controlled-open" @click="controlledOpen = !controlledOpen">
          Toggle controlled panel
        </button>
        <TrModelSelector
          data-testid="controlled-selector"
          :models="models"
          :model-value="controlledValue"
          :open="controlledOpen"
          placeholder="Choose model"
          @update:model-value="
            (val) => {
              controlledEvents = [...controlledEvents, `model:${val}`]
              controlledValue = val
            }
          "
          @update:open="
            (val) => {
              controlledEvents = [...controlledEvents, `open:${val}`]
              controlledOpen = val
            }
          "
        />
        <output class="demo-output" data-testid="controlled-state">{{ controlledValue }}:{{ controlledOpen }}</output>
        <output class="demo-output" data-testid="controlled-events">{{ JSON.stringify(controlledEvents) }}</output>
      </div>
      <div class="demo-row">
        <TrModelSelector
          data-testid="rejected-selector"
          :models="models"
          model-value="alpha"
          :open="false"
          @update:open="(val) => (rejectedEvents = [...rejectedEvents, `open:${val}`])"
        />
        <output class="demo-output" data-testid="rejected-events">{{ JSON.stringify(rejectedEvents) }}</output>
      </div>
    </section>

    <section class="demo-card">
      <h2>3. Custom Dynamic Renderers (Scoped Slots)</h2>
      <div class="demo-row">
        <TrModelSelector
          v-model="slotsSelected"
          data-testid="slots-selector"
          :models="models"
          searchable
          placeholder="Choose model"
          search-placeholder="Search models"
          :close-on-select="false"
          @change="recordSlotsChange"
        >
          <template #header="{ option, query }">
            <div data-testid="custom-header">{{ option?.label }}:{{ query }}</div>
          </template>
          <template #item="{ option, selected, highlighted }">
            <span>{{ option.label }} {{ selected ? 'selected' : '' }} {{ highlighted ? 'highlighted' : '' }}</span>
          </template>
          <template #empty="{ query }">
            <span data-testid="custom-empty">Nothing for {{ query }}</span>
          </template>
          <template #footer="{ values, setFeatureValue, close }">
            <div class="demo-row">
              <button
                type="button"
                data-testid="footer-toggle-search"
                @click="setFeatureValue('search', values.search !== true)"
              >
                Footer Search: {{ String(values.search ?? false) }}
              </button>
              <button
                type="button"
                data-testid="footer-close"
                @click="
                  () => {
                    slotsEvents = [...slotsEvents, 'footer-close']
                    close()
                  }
                "
              >
                Done
              </button>
            </div>
          </template>
        </TrModelSelector>
        <output class="demo-output" data-testid="slots-events">{{ JSON.stringify(slotsEvents) }}</output>
      </div>
    </section>

    <section class="demo-card">
      <h2>4. Keyboard Navigation (Non-Searchable)</h2>
      <div class="demo-row">
        <TrModelSelector
          v-model="keyboardSelected"
          data-testid="keyboard-selector"
          :models="models"
          :searchable="false"
          placeholder="Choose model"
          :close-on-select="false"
          @change="recordKeyboardChange"
        />
        <output class="demo-output" data-testid="keyboard-events">{{ JSON.stringify(keyboardEvents) }}</output>
      </div>
    </section>

    <section class="demo-card">
      <h2>5. Multi-Instance Isolation, Outside Click & Disabled</h2>
      <div class="demo-row">
        <TrModelSelector data-testid="primary-selector" :models="models" default-value="alpha" />
        <TrModelSelector data-testid="secondary-selector" :models="models" default-value="beta" />
        <button type="button" data-testid="outside-action">Outside</button>
        <TrModelSelector data-testid="disabled-selector" :models="models" default-value="alpha" disabled />
      </div>
    </section>

    <section class="demo-card">
      <h2>6. Variants, Sizes, Custom Filter, Non-Shrinking Width & Overlay Host</h2>
      <div class="demo-row">
        <TrModelSelector data-testid="size-small" :models="shortModels" size="small" variant="outline" />
        <TrModelSelector data-testid="size-normal" :models="shortModels" size="normal" variant="muted" />
        <TrModelSelector data-testid="size-large" :models="shortModels" size="large" variant="ghost" />
        <TrModelSelector
          data-testid="custom-panel-selector"
          :models="models"
          default-value="alpha"
          panel-class="demo-custom-panel"
        />
        <TrModelSelector
          data-testid="custom-filter-selector"
          :models="models"
          default-value="alpha"
          searchable
          search-placeholder="Filter by id"
          :filter-method="customFilter"
        />
        <TrModelSelector
          data-testid="dynamic-width-selector"
          :models="dynamicModels"
          default-value="short-a"
          searchable
          search-placeholder="Filter width"
        >
          <template #header>
            <button type="button" data-testid="load-wide-models" @click="dynamicModels = wideModels">
              Load wide models
            </button>
          </template>
        </TrModelSelector>
      </div>
      <div class="demo-floating-surface" data-tr-layout-mode="floating">
        <TrModelSelector v-model="floatingValue" data-testid="floating-host-selector" :models="models" />
        <div data-tr-floating-overlay-host />
      </div>
    </section>
  </main>
</template>
