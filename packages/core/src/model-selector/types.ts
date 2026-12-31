import modelSelectorZhCN from '../locales/zh-CN/model-selector'

export type ModelSelectorPlacement =
  | 'top'
  | 'top-start'
  | 'top-end'
  | 'right'
  | 'right-start'
  | 'right-end'
  | 'bottom'
  | 'bottom-start'
  | 'bottom-end'
  | 'left'
  | 'left-start'
  | 'left-end'

export type ModelSelectorVariant = 'outline' | 'ghost' | 'muted'
export type ModelSelectorSize = 'small' | 'normal' | 'large'
export type ModelSelectorPanelClass = string | readonly string[] | Record<string, boolean>

export type ModelSelectorFeatureValue = boolean | string
export type ModelSelectorFeatureValues = Readonly<Partial<Record<string, ModelSelectorFeatureValue>>>

export interface ModelSelectorFieldBase {
  key: string
  label: string
  disabled?: boolean
}

export interface ModelSelectorSelectFieldOption {
  value: string
  label: string
  disabled?: boolean
}

export type ModelSelectorField =
  | (ModelSelectorFieldBase & { type: 'switch'; defaultValue?: boolean })
  | (ModelSelectorFieldBase & {
      type: 'select'
      defaultValue?: string
      options: readonly ModelSelectorSelectFieldOption[]
    })

export interface ModelSelectorSnapshot {
  modelId: string | null
  featureValues: ModelSelectorFeatureValues
}

export interface ModelSelectorOption<TIcon = unknown> {
  id: string
  label: string
  description?: string
  icon?: TIcon | string
  disabled?: boolean
  group?: string
  features?: readonly ModelSelectorField[]
}

export type ModelSelectorFilterMethod<TIcon = unknown> = (query: string, option: ModelSelectorOption<TIcon>) => boolean

export interface ModelSelectorTriggerTextContext<TIcon = unknown> {
  model: ModelSelectorOption<TIcon>
  featureValues: ModelSelectorFeatureValues
}

export interface NormalizedModelSelectorOption<TIcon = unknown> {
  key: string
  index: number
  id: string
  label: string
  description?: string
  icon?: TIcon | string
  disabled: boolean
  groupKey: string
  searchText: string
  raw: ModelSelectorOption<TIcon>
}

export interface ModelSelectorOptionGroup<TIcon = unknown> {
  key: string
  index: number
  group: string
  label: string
  items: readonly NormalizedModelSelectorOption<TIcon>[]
}

export interface ModelSelectorTriggerContext<TIcon = unknown> {
  option: ModelSelectorOption<TIcon> | null
  label: string
  open: boolean
  featureValues: ModelSelectorFeatureValues
  text: string
}

export interface ModelSelectorItemContext<TIcon = unknown> {
  option: ModelSelectorOption<TIcon>
  selected: boolean
  highlighted: boolean
}

export interface ModelSelectorEmptyContext {
  query: string
}

export interface ModelSelectorPanelContext<TIcon = unknown> {
  option: ModelSelectorOption<TIcon> | null
  query: string
  close: () => void
}

export interface ModelSelectorFooterContext<TIcon = unknown> extends ModelSelectorPanelContext<TIcon> {
  values: ModelSelectorFeatureValues
  setFeatureValue: (key: string, value: ModelSelectorFeatureValue) => void
  disabled: boolean
}

export interface ModelSelectorCoreConfig<TIcon = unknown> {
  models?: readonly ModelSelectorOption<TIcon>[]
  value?: string | null
  defaultValue?: string | null
  valueControlled?: boolean
  featureValues?: ModelSelectorFeatureValues
  defaultFeatureValues?: ModelSelectorFeatureValues
  featureValuesControlled?: boolean
  open?: boolean
  defaultOpen?: boolean
  openControlled?: boolean
  closeOnSelect?: boolean
  disabled?: boolean
  searchable?: boolean
  placeholder?: string
  searchPlaceholder?: string
  emptyText?: string
  filterMethod?: ModelSelectorFilterMethod<TIcon>
  renderTriggerText?: (context: ModelSelectorTriggerTextContext<TIcon>) => string
  unwrapIcon?: (icon: TIcon) => TIcon
  devWarnings?: boolean
  onValueChange?: (value: string | null) => void
  onOpenChange?: (open: boolean) => void
  onChange?: (current: ModelSelectorSnapshot, previous: ModelSelectorSnapshot) => void
}

export const MODEL_SELECTOR_DEFAULTS = Object.freeze({
  defaultValue: null as string | null,
  defaultOpen: false,
  closeOnSelect: true,
  disabled: false,
  searchable: false,
  placeholder: modelSelectorZhCN.messages.modelSelector.placeholder,
  searchPlaceholder: modelSelectorZhCN.messages.modelSelector.searchPlaceholder,
  emptyText: modelSelectorZhCN.messages.modelSelector.emptyText,
  variant: 'outline' as ModelSelectorVariant,
  size: 'normal' as ModelSelectorSize,
  placement: 'bottom-start' as ModelSelectorPlacement,
  offset: 8,
})

/**
 * Shared DOM & CSS class contract enforced across Vue, React, and Angular views.
 */
export const MODEL_SELECTOR_CLASSES = Object.freeze({
  root: 'tr-model-selector',
  anchor: 'tr-model-selector__anchor',
  trigger: 'tr-model-selector__trigger',
  triggerContent: 'tr-model-selector__trigger-content',
  triggerIcon: 'tr-model-selector__trigger-icon',
  triggerLabel: 'tr-model-selector__trigger-label',
  triggerChevron: 'tr-model-selector__trigger-chevron',
  dropdownWrapper: 'tr-model-selector__dropdown-wrapper',
  dropdownSurface: 'tr-model-selector__dropdown-surface',
  panel: 'tr-model-selector__panel',
  header: 'tr-model-selector__header',
  search: 'tr-model-selector__search',
  searchIcon: 'tr-model-selector__search-icon',
  searchInput: 'tr-model-selector__search-input',
  empty: 'tr-model-selector__empty',
  emptyIcon: 'tr-model-selector__empty-icon',
  content: 'tr-model-selector__content',
  group: 'tr-model-selector__group',
  groupTitle: 'tr-model-selector__group-title',
  option: 'tr-model-selector__option',
  optionMain: 'tr-model-selector__option-main',
  optionIcon: 'tr-model-selector__option-icon',
  optionText: 'tr-model-selector__option-text',
  optionLabel: 'tr-model-selector__option-label',
  optionDescription: 'tr-model-selector__option-description',
  optionCheck: 'tr-model-selector__option-check',
  footer: 'tr-model-selector__footer',
  fields: 'tr-model-selector__fields',
  field: 'tr-model-selector__field',
  fieldLabel: 'tr-model-selector__field-label',
  fieldSwitch: 'tr-model-selector__field-switch',
  fieldOptions: 'tr-model-selector__field-options',
  fieldOption: 'tr-model-selector__field-option',
  fieldEmpty: 'tr-model-selector__field-empty',
})
