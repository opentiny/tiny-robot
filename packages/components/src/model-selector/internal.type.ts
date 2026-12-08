import type {
  ModelSelectorOptionGroup as CoreModelSelectorOptionGroup,
  NormalizedModelSelectorOption as CoreNormalizedModelSelectorOption,
} from '@opentiny/tiny-robot-core'
import type { Component } from 'vue'

export type NormalizedModelSelectorOption = CoreNormalizedModelSelectorOption<Component>
export type ModelSelectorOptionGroup = CoreModelSelectorOptionGroup<Component>
