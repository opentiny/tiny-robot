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
import type { ComponentType, HTMLAttributes, ReactNode, SVGProps } from 'react'

export type {
  ModelSelectorVariant,
  ModelSelectorSize,
  ModelSelectorPanelClass,
  ModelSelectorFeatureValue,
  ModelSelectorFeatureValues,
  ModelSelectorFieldBase,
  ModelSelectorField,
  ModelSelectorSnapshot,
  ModelSelectorEmptyContext,
  Placement,
}

export type ReactModelSelectorIcon = ComponentType<SVGProps<SVGSVGElement>> | ReactNode

export type ReactModelSelectorOption = CoreModelSelectorOption<ReactModelSelectorIcon>
export type ReactModelSelectorFilterMethod = CoreModelSelectorFilterMethod<ReactModelSelectorIcon>
export type ReactModelSelectorTriggerTextContext = CoreModelSelectorTriggerTextContext<ReactModelSelectorIcon>
export type ReactModelSelectorTriggerContext = ModelSelectorTriggerContext<ReactModelSelectorIcon>
export type ReactModelSelectorItemContext = ModelSelectorItemContext<ReactModelSelectorIcon>
export type ReactModelSelectorPanelContext = ModelSelectorPanelContext<ReactModelSelectorIcon>
export type ReactModelSelectorFooterContext = ModelSelectorFooterContext<ReactModelSelectorIcon>

export interface ModelSelectorProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onChange' | 'defaultValue'> {
  models?: readonly ReactModelSelectorOption[]
  value?: string | null
  defaultValue?: string | null
  featureValues?: ModelSelectorFeatureValues
  defaultFeatureValues?: ModelSelectorFeatureValues
  renderTriggerText?: (context: ReactModelSelectorTriggerTextContext) => string
  open?: boolean
  defaultOpen?: boolean
  closeOnSelect?: boolean
  disabled?: boolean
  searchable?: boolean
  placeholder?: string
  searchPlaceholder?: string
  emptyText?: string
  filterMethod?: ReactModelSelectorFilterMethod
  variant?: ModelSelectorVariant
  size?: ModelSelectorSize
  placement?: Placement
  offset?: number
  appendTo?: string | HTMLElement
  panelClass?: ModelSelectorPanelClass
  onValueChange?: (value: string | null) => void
  onOpenChange?: (open: boolean) => void
  onChange?: (current: ModelSelectorSnapshot, previous: ModelSelectorSnapshot) => void
  renderTrigger?: (context: ReactModelSelectorTriggerContext) => ReactNode
  renderItem?: (context: ReactModelSelectorItemContext) => ReactNode
  renderEmpty?: (context: ModelSelectorEmptyContext) => ReactNode
  renderHeader?: (context: ReactModelSelectorPanelContext) => ReactNode
  renderFooter?: (context: ReactModelSelectorFooterContext) => ReactNode
}
