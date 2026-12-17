import type { Placement } from '@opentiny/tiny-robot-core/dom'
import type {
  ModelSelectorEmptyContext,
  ModelSelectorFeatureValue,
  ModelSelectorFeatureValues,
  ModelSelectorField,
  ModelSelectorFieldBase,
  ModelSelectorFooterContext,
  ModelSelectorItemContext,
  ModelSelectorOption as CoreModelSelectorOption,
  ModelSelectorPanelClass,
  ModelSelectorPanelContext,
  ModelSelectorSize,
  ModelSelectorSnapshot,
  ModelSelectorTriggerContext,
  ModelSelectorTriggerTextContext as CoreModelSelectorTriggerTextContext,
  ModelSelectorVariant,
} from '@opentiny/tiny-robot-core/model-selector'
import type { Component, VNode } from 'vue'

export type {
  ModelSelectorVariant,
  ModelSelectorSize,
  ModelSelectorPanelClass,
  ModelSelectorFeatureValue,
  ModelSelectorFeatureValues,
  ModelSelectorFieldBase,
  ModelSelectorField,
  ModelSelectorSnapshot,
}

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface ModelSelectorOption extends CoreModelSelectorOption<Component> {}
export type ModelSelectorFilterMethod = (query: string, option: ModelSelectorOption) => boolean
export interface ModelSelectorTriggerTextContext extends CoreModelSelectorTriggerTextContext<Component> {
  model: ModelSelectorOption
}

export interface ModelSelectorProps {
  models?: readonly ModelSelectorOption[]
  modelValue?: string | null
  defaultValue?: string | null
  featureValues?: ModelSelectorFeatureValues
  defaultFeatureValues?: ModelSelectorFeatureValues
  renderTriggerText?: (context: ModelSelectorTriggerTextContext) => string
  open?: boolean
  defaultOpen?: boolean
  closeOnSelect?: boolean
  disabled?: boolean
  searchable?: boolean
  placeholder?: string
  searchPlaceholder?: string
  emptyText?: string
  filterMethod?: ModelSelectorFilterMethod
  variant?: ModelSelectorVariant
  size?: ModelSelectorSize
  placement?: Placement
  offset?: number
  appendTo?: string | HTMLElement
  panelClass?: ModelSelectorPanelClass
}

export interface ModelSelectorTriggerSlotProps extends ModelSelectorTriggerContext<Component> {
  option: ModelSelectorOption | null
}
export interface ModelSelectorItemSlotProps extends ModelSelectorItemContext<Component> {
  option: ModelSelectorOption
}
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface ModelSelectorEmptySlotProps extends ModelSelectorEmptyContext {}
export interface ModelSelectorSlotProps extends ModelSelectorPanelContext<Component> {
  option: ModelSelectorOption | null
}
export interface ModelSelectorFooterSlotProps extends ModelSelectorFooterContext<Component> {
  option: ModelSelectorOption | null
}

export interface ModelSelectorSlots {
  trigger?: (props: ModelSelectorTriggerSlotProps) => VNode | VNode[]
  item?: (props: ModelSelectorItemSlotProps) => VNode | VNode[]
  empty?: (props: ModelSelectorEmptySlotProps) => VNode | VNode[]
  header?: (props: ModelSelectorSlotProps) => VNode | VNode[]
  footer?: (props: ModelSelectorFooterSlotProps) => VNode | VNode[]
}

export interface ModelSelectorEmits {
  (event: 'update:modelValue', value: string | null): void
  (event: 'change', current: ModelSelectorSnapshot, previous: ModelSelectorSnapshot): void
  (event: 'update:open', open: boolean): void
}
