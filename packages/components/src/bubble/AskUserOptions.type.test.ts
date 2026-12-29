import type { TrAskUserOptions } from '../index'

declare function render(props: InstanceType<typeof TrAskUserOptions>['$props']): void

const options = [{ label: 'Vue', value: 'vue' }]
render({ options, modelValue: 'vue' })
render({ options, mode: 'single', modelValue: 'vue' })
render({ options, mode: 'multiple', modelValue: ['vue'] })
render({ options, mode: 'action', onSelect: (value: string) => value })

// @ts-expect-error Omitted mode defaults to single selection.
render({ options, modelValue: ['vue'] })
// @ts-expect-error Single selection takes one option value.
render({ options, mode: 'single', modelValue: ['vue'] })
// @ts-expect-error Multiple selection takes an array of option values.
render({ options, mode: 'multiple', modelValue: 'vue' })
// @ts-expect-error Actions emit a decision without a selection model.
render({ options, mode: 'action', modelValue: 'vue' })
