import {
  getDuplicateModelIds as coreGetDuplicateModelIds,
  normalizeModelOptions as coreNormalizeModelOptions,
} from '@opentiny/tiny-robot-core/model-selector'
import { toRaw, type Component } from 'vue'
import type { ModelSelectorOption } from './index.type'
import type { NormalizedModelSelectorOption } from './internal.type'

export function normalizeModelOptions(
  models: readonly ModelSelectorOption[],
): readonly NormalizedModelSelectorOption[] {
  return coreNormalizeModelOptions<Component>(models, {
    unwrapIcon: (icon) => toRaw(icon),
  })
}

export function getDuplicateModelIds(models: readonly ModelSelectorOption[]): string[] {
  return coreGetDuplicateModelIds(models)
}
