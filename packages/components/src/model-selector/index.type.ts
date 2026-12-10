import type { Placement } from '@opentiny/tiny-robot-core/dom'
import type {
  ModelSelectorEmptyContext,
  ModelSelectorFeatureValue,
  ModelSelectorFeatureValues,
  ModelSelectorField,
  ModelSelectorFieldBase,
  ModelSelectorFilterMethod as CoreModelSelectorFilterMethod,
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

export type ModelSelectorOption = CoreModelSelectorOption<Component>
export type ModelSelectorFilterMethod = CoreModelSelectorFilterMethod<Component>
export type ModelSelectorTriggerTextContext = CoreModelSelectorTriggerTextContext<Component>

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

export type ModelSelectorTriggerSlotProps = ModelSelectorTriggerContext<Component>
export type ModelSelectorItemSlotProps = ModelSelectorItemContext<Component>
export type ModelSelectorEmptySlotProps = ModelSelectorEmptyContext
export type ModelSelectorSlotProps = ModelSelectorPanelContext<Component>
export type ModelSelectorFooterSlotProps = ModelSelectorFooterContext<Component>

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
