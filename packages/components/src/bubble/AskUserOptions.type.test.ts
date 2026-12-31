import type { TrAskUserOptions } from '../index'

declare const render: typeof TrAskUserOptions

const options = [{ label: 'Vue', value: 'vue' }]
const updateSingle = (value: string) => value
const updateMultiple = (values: string[]) => values
render({ options, modelValue: 'vue', 'onUpdate:modelValue': updateSingle })
render({ options, mode: 'single', modelValue: 'vue', 'onUpdate:modelValue': updateSingle })
render({ options, mode: 'multiple', modelValue: ['vue'], 'onUpdate:modelValue': updateMultiple })
render({ options, mode: 'action', onSelect: (value: string) => value })

// @ts-expect-error Omitted mode defaults to single selection.
render({ options, modelValue: ['vue'] })
// @ts-expect-error Single selection takes one option value.
render({ options, mode: 'single', modelValue: ['vue'] })
// @ts-expect-error Multiple selection takes an array of option values.
render({ options, mode: 'multiple', modelValue: 'vue' })
// @ts-expect-error Actions emit a decision without a selection model.
render({ options, mode: 'action', modelValue: 'vue' })
// @ts-expect-error A single selection emits a string.
render({ options, mode: 'single', 'onUpdate:modelValue': updateMultiple })
// @ts-expect-error Multiple selection emits an array.
render({ options, mode: 'multiple', 'onUpdate:modelValue': updateSingle })
// @ts-expect-error Actions have no model update listener.
render({ options, mode: 'action', 'onUpdate:modelValue': updateSingle })
