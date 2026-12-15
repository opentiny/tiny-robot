<script setup lang="ts">
import { shallowRef } from 'vue'
import {
  TrModelSelector,
  type ModelSelectorFeatureValues,
  type ModelSelectorOption,
  type ModelSelectorSnapshot,
} from '@opentiny/tiny-robot'

const props = withDefaults(
  defineProps<{
    searchable?: boolean
    closeOnSelect?: boolean
    disabled?: boolean
    defaultValue?: string | null
    defaultFeatureValues?: ModelSelectorFeatureValues
    triggerSlot?: boolean
  }>(),
  {
    searchable: true,
    closeOnSelect: true,
    disabled: false,
    defaultValue: 'alpha',
    triggerSlot: false,
  },
)

const models: ModelSelectorOption[] = [
  {
    id: 'alpha',
    label: 'Alpha',
    features: [
      { key: 'search', label: '搜索', type: 'switch' },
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
    id: 'bravo',
    label: 'Bravo',
    features: [
      { key: 'search', label: '搜索', type: 'switch' },
      {
        key: 'mode',
        label: '模式',
        type: 'select',
        defaultValue: 'low',
        options: [
          { value: 'low', label: '低' },
          { value: 'high', label: '高' },
        ],
      },
    ],
  },
  { id: 'locked', label: 'Locked', disabled: true },
  { id: 'charlie', label: 'Charlie' },
  { id: 'delta', label: 'Delta' },
]
const visibleModels = shallowRef<ModelSelectorOption[]>(models)
const events = shallowRef<string[]>([])

function record(event: string) {
  events.value = [...events.value, event]
}

function handleChange(current: ModelSelectorSnapshot) {
  record(`change:${current.modelId}`)
}

function removeAlpha() {
  visibleModels.value = models.filter((model) => model.id !== 'alpha')
}

function restoreAlpha() {
  visibleModels.value = models
}
</script>

<template>
  <TrModelSelector
    :models="visibleModels"
    :default-value="props.defaultValue"
    :default-feature-values="props.defaultFeatureValues"
    :searchable="props.searchable"
    :close-on-select="props.closeOnSelect"
    :disabled="props.disabled"
    placeholder="Choose model"
    search-placeholder="Search models"
    @update:model-value="(value) => record(`model:${value}`)"
    @update:open="(open) => record(`open:${open}`)"
    @change="handleChange"
  >
    <template v-if="props.triggerSlot" #trigger="{ option, label, open, featureValues, text }">
      <span data-testid="trigger-slot">{{
        JSON.stringify({ id: option?.id ?? null, label, open, featureValues, text })
      }}</span>
    </template>
  </TrModelSelector>
  <button data-testid="remove-alpha" type="button" @click="removeAlpha">Remove Alpha</button>
  <button data-testid="restore-alpha" type="button" @click="restoreAlpha">Restore Alpha</button>
  <output data-testid="events">{{ JSON.stringify(events) }}</output>
</template>
