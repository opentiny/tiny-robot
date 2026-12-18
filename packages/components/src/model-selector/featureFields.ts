import {
  normalizeModelFields as coreNormalizeModelFields,
  type ModelSelectorField,
} from '@opentiny/tiny-robot-core/model-selector'

export {
  isModelFieldValue,
  canSetModelFieldValue,
  resolveModelFeatureValues,
  pickModelFeatureValues,
} from '@opentiny/tiny-robot-core/model-selector'

/**
 * Vue-compatible wrapper that keeps Core normalization results immutable internally
 * while returning mutable copies at the public Vue helper boundary.
 */
export function normalizeModelFields(fields: readonly ModelSelectorField[] = []): ModelSelectorField[] {
  return coreNormalizeModelFields(fields).map((field) =>
    field.type === 'switch'
      ? { ...field }
      : {
          ...field,
          options: field.options.map((option) => ({ ...option })),
        },
  )
}
