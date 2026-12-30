import type { LocalePack } from '../../i18n/types'
import type { ModelSelectorLocaleMessages } from '../zh-CN/model-selector'

export const modelSelectorEnUS: LocalePack<ModelSelectorLocaleMessages> = Object.freeze({
  locale: 'en-US',
  messages: Object.freeze({
    modelSelector: Object.freeze({
      placeholder: 'Select model',
      searchPlaceholder: 'Search models',
      emptyText: 'No available models',
    }),
  }),
})

export default modelSelectorEnUS
