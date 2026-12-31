<script setup lang="ts">
import {
  TrConfigProvider,
  TrModelSelector,
  type Direction,
  type ModelSelectorOption,
  type ModelSelectorSnapshot,
} from '@opentiny/tiny-robot'
import enUS from '@opentiny/tiny-robot/locales/en-US'
import zhCN from '@opentiny/tiny-robot/locales/zh-CN'
import { IconDeepseek } from '@opentiny/tiny-robot-svgs'
import { shallowRef } from 'vue'

const BETA_ICON_URL =
  'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" fill="%231476ff"/></svg>'

const baseModels: readonly ModelSelectorOption[] = [
  {
    id: 'alpha',
    label: 'Alpha model',
    description: 'Fast multimodal model',
    group: 'Team Alpha',
    icon: IconDeepseek,
    features: [
      { key: 'search', label: '搜索', type: 'switch', defaultValue: false },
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
    ],
  },
  {
    id: 'locked',
    label: 'Locked model',
    description: 'Unavailable model',
    group: 'Team Alpha',
    disabled: true,
  },
  {
    id: 'beta',
    label: 'Beta model',
    description: 'Only custom filter finds this',
    group: 'Team Beta',
    icon: BETA_ICON_URL,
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
const keyboardEvents = shallowRef<string[]>([])

const controlledValue = shallowRef<string | null>('alpha')
const controlledOpen = shallowRef(false)
const rejectUpdates = shallowRef(false)
const controlledEvents = shallowRef<string[]>([])

const showMountable = shallowRef(true)
const dynamicModels = shallowRef<readonly ModelSelectorOption[]>(shortModels)
const i18nLocale = shallowRef<'zh-CN' | 'en-US'>('zh-CN')
const i18nDir = shallowRef<Direction>('inherit')
const i18nLocales = [zhCN, enUS] as const

function handleBasicChange(current: ModelSelectorSnapshot, previous: ModelSelectorSnapshot) {
  if (current.modelId !== previous.modelId) {
    basicEvents.value = [...basicEvents.value, `model:${current.modelId}`]
    return
  }
  for (const [key, value] of Object.entries(current.featureValues)) {
    if (value !== previous.featureValues[key]) {
      basicEvents.value = [...basicEvents.value, `field:${key}=${String(value)}`]
    }
  }
}

function handleKeyboardChange(current: ModelSelectorSnapshot, previous: ModelSelectorSnapshot) {
  if (current.modelId !== previous.modelId) {
    keyboardEvents.value = [...keyboardEvents.value, `model:${current.modelId}`]
  }
}

function handleControlledValueChange(value: string | null) {
  controlledEvents.value = [...controlledEvents.value, `model:${value}`]
  if (!rejectUpdates.value) {
    controlledValue.value = value
  }
}

function handleControlledOpenChange(open: boolean) {
  controlledEvents.value = [...controlledEvents.value, `open:${open}`]
  if (!rejectUpdates.value) {
    controlledOpen.value = open
  }
}

function customFilterById(query: string, option: ModelSelectorOption) {
  return option.id.includes(query.trim().toLowerCase())
}

function loadWideModels() {
  dynamicModels.value = wideModels
}

function toggleI18nLocale() {
  i18nLocale.value = i18nLocale.value === 'zh-CN' ? 'en-US' : 'zh-CN'
}

function toggleI18nDir() {
  i18nDir.value = i18nDir.value === 'inherit' ? 'rtl' : 'inherit'
}
</script>

<template>
  <section class="demo-card">
    <h2>1. Basic Grouped Selection, Icons, Search &amp; Feature Fields</h2>
    <div class="demo-row">
      <div data-testid="model-selector-basic">
        <TrModelSelector
          :models="baseModels"
          default-value="alpha"
          searchable
          placeholder="Choose model"
          search-placeholder="Search models"
          @change="handleBasicChange"
        />
      </div>
      <output class="demo-output" data-testid="model-selector-basic-events">{{ JSON.stringify(basicEvents) }}</output>
    </div>
  </section>

  <section class="demo-card">
    <h2>2. Controlled Value/Open &amp; Rejected Updates</h2>
    <div class="demo-row">
      <button type="button" data-testid="model-selector-controlled-open-btn" @click="controlledOpen = !controlledOpen">
        Toggle Controlled Open
      </button>
      <button
        type="button"
        data-testid="model-selector-controlled-reject-toggle"
        @click="rejectUpdates = !rejectUpdates"
      >
        Reject Updates: {{ rejectUpdates }}
      </button>
      <div data-testid="model-selector-controlled">
        <TrModelSelector
          :models="baseModels"
          :model-value="controlledValue"
          :open="controlledOpen"
          placeholder="Controlled model"
          @update:model-value="handleControlledValueChange"
          @update:open="handleControlledOpenChange"
        />
      </div>
      <output class="demo-output" data-testid="model-selector-controlled-state">
        {{ controlledValue }}:{{ controlledOpen }}:{{ rejectUpdates }}
      </output>
      <output class="demo-output" data-testid="model-selector-controlled-events">
        {{ JSON.stringify(controlledEvents) }}
      </output>
    </div>
  </section>

  <section class="demo-card">
    <h2>3. Contextual Dynamic Renderers (Header, Item, Empty, Footer)</h2>
    <div class="demo-row">
      <div data-testid="model-selector-slots">
        <TrModelSelector
          :models="baseModels"
          default-value="alpha"
          searchable
          :close-on-select="false"
          placeholder="Choose model"
          search-placeholder="Search models"
        >
          <template #header="{ option, query }">
            <div data-testid="model-selector-slots-header">{{ option?.label }}:{{ query }}</div>
          </template>
          <template #item="{ option, selected, highlighted }">
            <span>{{ option.label }} {{ selected ? 'selected' : '' }} {{ highlighted ? 'highlighted' : '' }}</span>
          </template>
          <template #empty="{ query }">
            <span data-testid="model-selector-slots-empty">Nothing for {{ query }}</span>
          </template>
          <template #footer="{ values, setFeatureValue, close }">
            <div class="demo-row">
              <button
                type="button"
                data-testid="model-selector-slots-footer-toggle"
                @click="setFeatureValue('search', values.search !== true)"
              >
                Footer Search: {{ String(values.search) }}
              </button>
              <button type="button" data-testid="model-selector-slots-footer-close" @click="close()">
                Close Panel
              </button>
            </div>
          </template>
        </TrModelSelector>
      </div>
    </div>
  </section>

  <section class="demo-card">
    <h2>4. Keyboard Navigation &amp; Disabled Skipping</h2>
    <div class="demo-row">
      <div data-testid="model-selector-keyboard">
        <TrModelSelector
          :models="baseModels"
          default-value="alpha"
          :searchable="false"
          :close-on-select="false"
          placeholder="Keyboard model"
          @change="handleKeyboardChange"
        />
      </div>
      <output class="demo-output" data-testid="model-selector-keyboard-events">
        {{ JSON.stringify(keyboardEvents) }}
      </output>
    </div>
  </section>

  <section class="demo-card">
    <h2>5. Multi-Instance Isolation, Outside Click, Disabled &amp; Unmount Cleanup</h2>
    <div class="demo-row">
      <button type="button" data-testid="model-selector-outside-action">Outside</button>
      <div data-testid="model-selector-primary">
        <TrModelSelector :models="baseModels" default-value="alpha" placeholder="Primary model" />
      </div>
      <div data-testid="model-selector-secondary">
        <TrModelSelector :models="baseModels" default-value="beta" placeholder="Secondary model" />
      </div>
      <div data-testid="model-selector-disabled">
        <TrModelSelector :models="baseModels" disabled placeholder="Disabled model" />
      </div>
      <button type="button" data-testid="model-selector-unmount-btn" @click="showMountable = !showMountable">
        Toggle Mount
      </button>
      <div v-if="showMountable" data-testid="model-selector-mountable">
        <TrModelSelector
          :models="baseModels"
          default-value="alpha"
          searchable
          placeholder="Mountable model"
          search-placeholder="Search mountable"
        />
      </div>
    </div>
  </section>

  <section class="demo-card">
    <h2>6. Sizes, Custom Panel Class, Custom Filter, Non-Shrinking Width &amp; Floating Host</h2>
    <div class="demo-row">
      <div data-testid="model-selector-size-small">
        <TrModelSelector :models="shortModels" size="small" placeholder="Small" />
      </div>
      <div data-testid="model-selector-size-normal">
        <TrModelSelector :models="shortModels" size="normal" placeholder="Normal" />
      </div>
      <div data-testid="model-selector-size-large">
        <TrModelSelector :models="shortModels" size="large" placeholder="Large" />
      </div>
      <div data-testid="model-selector-custom-panel">
        <TrModelSelector :models="baseModels" panel-class="demo-custom-panel" placeholder="Custom panel" />
      </div>
      <div data-testid="model-selector-custom-filter">
        <TrModelSelector
          :models="baseModels"
          default-value="alpha"
          searchable
          search-placeholder="Filter by id"
          :filter-method="customFilterById"
        />
      </div>
      <div data-testid="model-selector-dynamic-width">
        <TrModelSelector :models="dynamicModels" default-value="short-a" searchable search-placeholder="Filter width">
          <template #header>
            <button type="button" data-testid="model-selector-load-wide" @click="loadWideModels">
              Load wide models
            </button>
          </template>
        </TrModelSelector>
      </div>
    </div>

    <div class="demo-floating-surface" data-tr-layout-mode="floating">
      <div data-tr-floating-overlay-host data-testid="model-selector-floating-overlay-host"></div>
      <div data-testid="model-selector-floating-host">
        <TrModelSelector :models="baseModels" default-value="alpha" placeholder="Floating host model" />
      </div>
    </div>
  </section>

  <section class="demo-card">
    <h2>7. Internationalization (i18n) &amp; Direction (lang / dir)</h2>
    <div class="demo-row">
      <div data-testid="model-selector-i18n-unconfigured">
        <TrModelSelector :models="baseModels" searchable />
      </div>
      <button type="button" data-testid="model-selector-i18n-toggle-locale" @click="toggleI18nLocale">
        Locale: {{ i18nLocale }}
      </button>
      <button type="button" data-testid="model-selector-i18n-toggle-dir" @click="toggleI18nDir">
        Dir: {{ i18nDir }}
      </button>
      <TrConfigProvider :locale="i18nLocale" :locales="i18nLocales" :dir="i18nDir">
        <div data-testid="model-selector-i18n-dynamic">
          <TrModelSelector :models="baseModels" searchable />
        </div>
        <div data-testid="model-selector-i18n-explicit">
          <TrModelSelector :models="baseModels" searchable lang="zh-Hans" dir="ltr" />
        </div>
        <div data-testid="model-selector-i18n-explicit-inherit">
          <TrModelSelector :models="baseModels" searchable lang="" dir="inherit" />
        </div>
        <div data-testid="model-selector-i18n-explicit-auto">
          <TrModelSelector :models="baseModels" searchable dir="auto" />
        </div>
        <div data-testid="model-selector-i18n-empty">
          <TrModelSelector :models="[]" placeholder="" search-placeholder="" empty-text="" searchable />
        </div>
      </TrConfigProvider>
    </div>
  </section>
</template>
