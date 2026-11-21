import type { Component } from 'vue'
import type {
  ModelSelectorOptionGroup as CoreModelSelectorOptionGroup,
  NormalizedModelSelectorOption as CoreNormalizedModelSelectorOption,
} from '@opentiny/tiny-robot-core'

export type NormalizedModelSelectorOption = CoreNormalizedModelSelectorOption<Component>
export type ModelSelectorOptionGroup = CoreModelSelectorOptionGroup<Component>
