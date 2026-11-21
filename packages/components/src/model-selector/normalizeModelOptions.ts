import { toRaw } from 'vue'
import { getDuplicateModelIds, normalizeModelOptions as normalizeCoreModelOptions } from '@opentiny/tiny-robot-core'
import type { ModelSelectorOption } from './index.type'
import type { NormalizedModelSelectorOption } from './internal.type'

export function normalizeModelOptions(
  models: readonly ModelSelectorOption[],
): readonly NormalizedModelSelectorOption[] {
  return normalizeCoreModelOptions(models, {
    unwrapIcon: (icon) => toRaw(icon),
  })
}

export { getDuplicateModelIds }
