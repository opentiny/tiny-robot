import type { Component } from 'vue'
import {
  canSetModelFieldValue,
  isModelFieldValue,
  normalizeModelFields,
  pickModelFeatureValues,
  resolveModelFeatureValues,
} from './featureFields'
import type {
  ModelSelectorEmits,
  ModelSelectorEmptySlotProps,
  ModelSelectorFeatureValue,
  ModelSelectorFeatureValues,
  ModelSelectorField,
  ModelSelectorFieldBase,
  ModelSelectorFilterMethod,
  ModelSelectorFooterSlotProps,
  ModelSelectorItemSlotProps,
  ModelSelectorOption,
  ModelSelectorPanelClass,
  ModelSelectorProps,
  ModelSelectorSize,
  ModelSelectorSlotProps,
  ModelSelectorSlots,
  ModelSelectorSnapshot,
  ModelSelectorTriggerSlotProps,
  ModelSelectorTriggerTextContext,
  ModelSelectorVariant,
} from './index.type'

const icon = {} as Component

const baseField: ModelSelectorFieldBase = {
  key: 'base',
  label: 'Base',
  disabled: false,
}

const switchField: ModelSelectorField = {
  key: 'search',
  label: 'Search',
  type: 'switch',
  defaultValue: false,
}

const selectField: ModelSelectorField = {
  key: 'reasoning',
  label: 'Reasoning',
  type: 'select',
  defaultValue: 'low',
  options: [
    { value: 'low', label: 'Low' },
    { value: 'high', label: 'High', disabled: true },
  ],
}

const optionWithComponentIcon: ModelSelectorOption = {
  id: 'alpha',
  label: 'Alpha',
  description: 'Fast model',
  icon,
  group: 'Team Alpha',
  features: [switchField, selectField],
}

const optionWithUrlIcon: ModelSelectorOption = {
  id: 'beta',
  label: 'Beta',
  icon: 'https://example.com/beta.svg',
  disabled: true,
}

const variant: ModelSelectorVariant = 'outline'
const size: ModelSelectorSize = 'normal'
const panelClassString: ModelSelectorPanelClass = 'custom-panel'
const panelClassArray: ModelSelectorPanelClass = ['a', 'b']
const panelClassRecord: ModelSelectorPanelClass = { active: true }

const featureValue: ModelSelectorFeatureValue = true
const featureValues: ModelSelectorFeatureValues = {
  search: true,
  reasoning: 'low',
}

const snapshot: ModelSelectorSnapshot = {
  modelId: 'alpha',
  featureValues,
}

const filterMethod: ModelSelectorFilterMethod = (query, option) => option.id.includes(query)
const triggerTextCtx: ModelSelectorTriggerTextContext = {
  model: optionWithComponentIcon,
  featureValues,
}

const props: ModelSelectorProps = {
  models: [optionWithComponentIcon, optionWithUrlIcon],
  modelValue: 'alpha',
  defaultValue: null,
  featureValues,
  defaultFeatureValues: { search: false },
  renderTriggerText: ({ model, featureValues: values }) => `${model.label}:${String(values.search)}`,
  open: false,
  defaultOpen: false,
  closeOnSelect: true,
  disabled: false,
  searchable: true,
  placeholder: 'Choose model',
  searchPlaceholder: 'Search models',
  emptyText: 'No models',
  filterMethod,
  variant,
  size,
  placement: 'bottom-start',
  offset: 8,
  appendTo: 'body',
  panelClass: panelClassRecord,
}

const triggerSlotProps: ModelSelectorTriggerSlotProps = {
  option: optionWithComponentIcon,
  label: 'Alpha',
  open: true,
  featureValues,
  text: 'Alpha',
}

const itemSlotProps: ModelSelectorItemSlotProps = {
  option: optionWithComponentIcon,
  selected: true,
  highlighted: false,
}

const emptySlotProps: ModelSelectorEmptySlotProps = {
  query: 'missing',
}

const headerSlotProps: ModelSelectorSlotProps = {
  option: optionWithComponentIcon,
  query: 'alpha',
  close: () => undefined,
}

const footerSlotProps: ModelSelectorFooterSlotProps = {
  ...headerSlotProps,
  values: featureValues,
  setFeatureValue: (key, value) => {
    const k: string = key
    const v: ModelSelectorFeatureValue = value
    void k
    void v
  },
  disabled: false,
}

const slots: ModelSelectorSlots = {
  trigger: (slotProps) => {
    const text: string = slotProps.text
    void text
    return []
  },
  item: (slotProps) => {
    const id: string = slotProps.option.id
    void id
    return []
  },
  empty: (slotProps) => {
    const query: string = slotProps.query
    void query
    return []
  },
  header: (slotProps) => {
    slotProps.close()
    return []
  },
  footer: (slotProps) => {
    slotProps.setFeatureValue('search', true)
    slotProps.close()
    return []
  },
}

declare const emit: ModelSelectorEmits
emit('update:modelValue', 'alpha')
emit('update:modelValue', null)
emit('update:open', true)
emit('change', snapshot, { modelId: null, featureValues: {} })

const normalizedFields: readonly ModelSelectorField[] = normalizeModelFields([switchField, selectField])
const resolvedValues: ModelSelectorFeatureValues = resolveModelFeatureValues(normalizedFields, featureValues)
const pickedValues: ModelSelectorFeatureValues = pickModelFeatureValues(normalizedFields, featureValues)
const isValidValue: boolean = isModelFieldValue(switchField, true)
const canSet: boolean = canSetModelFieldValue(selectField, 'low')

// @ts-expect-error Variant must be 'outline' | 'ghost' | 'muted'
const invalidVariant: ModelSelectorVariant = 'solid'
// @ts-expect-error Size must be 'small' | 'normal' | 'large'
const invalidSize: ModelSelectorSize = 'xl'
// @ts-expect-error Select field requires options array
const invalidSelectField: ModelSelectorField = { key: 'mode', label: 'Mode', type: 'select' }
// @ts-expect-error Feature values only support boolean | string
const invalidFeatureValue: ModelSelectorFeatureValue = 123
// @ts-expect-error Model option requires id and label
const invalidOption: ModelSelectorOption = { id: 'only-id' }

void baseField
void panelClassString
void panelClassArray
void featureValue
void triggerTextCtx
void props
void triggerSlotProps
void itemSlotProps
void emptySlotProps
void headerSlotProps
void footerSlotProps
void slots
void resolvedValues
void pickedValues
void isValidValue
void canSet
void invalidVariant
void invalidSize
void invalidSelectField
void invalidFeatureValue
void invalidOption
