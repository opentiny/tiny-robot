import type { ModelSelectorFeatureValue, ModelSelectorFeatureValues, ModelSelectorField } from './types'

export function normalizeModelFields(fields: readonly ModelSelectorField[] = []): readonly ModelSelectorField[] {
  const keys = new Set<string>()
  const normalized: ModelSelectorField[] = []

  for (const field of fields) {
    if (keys.has(field.key)) continue
    keys.add(field.key)

    if (field.type === 'switch') {
      normalized.push(Object.freeze({ ...field }))
      continue
    }

    const values = new Set<string>()
    const options = field.options
      .filter((option) => {
        if (values.has(option.value)) return false
        values.add(option.value)
        return true
      })
      .map((option) => Object.freeze({ ...option }))

    normalized.push(
      Object.freeze({
        ...field,
        options: Object.freeze(options),
      }),
    )
  }

  return Object.freeze(normalized)
}

export function isModelFieldValue(field: ModelSelectorField, value: unknown): value is ModelSelectorFeatureValue {
  return field.type === 'switch'
    ? typeof value === 'boolean'
    : typeof value === 'string' && field.options.some((option) => option.value === value && !option.disabled)
}

export function canSetModelFieldValue(field: ModelSelectorField, value: unknown): value is ModelSelectorFeatureValue {
  return !field.disabled && isModelFieldValue(field, value)
}

export function resolveModelFeatureValues(
  fields: readonly ModelSelectorField[] = [],
  values: ModelSelectorFeatureValues = {},
): ModelSelectorFeatureValues {
  return Object.freeze(
    Object.fromEntries(
      normalizeModelFields(fields).flatMap((field) => {
        const current = Object.prototype.hasOwnProperty.call(values, field.key) ? values[field.key] : undefined
        if (isModelFieldValue(field, current)) return [[field.key, current]]
        if (field.type === 'switch') return [[field.key, field.defaultValue ?? false]]
        const fallback =
          field.options.find((option) => option.value === field.defaultValue && !option.disabled) ??
          field.options.find((option) => !option.disabled)
        return fallback ? [[field.key, fallback.value]] : []
      }),
    ),
  )
}

export function pickModelFeatureValues(
  fields: readonly ModelSelectorField[],
  values: ModelSelectorFeatureValues = {},
): ModelSelectorFeatureValues {
  return Object.freeze(
    Object.fromEntries(
      normalizeModelFields(fields).flatMap((field) =>
        Object.prototype.hasOwnProperty.call(values, field.key) && isModelFieldValue(field, values[field.key])
          ? [[field.key, values[field.key]]]
          : [],
      ),
    ),
  )
}
