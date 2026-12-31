import { composeLocalePacks } from '../../i18n/messages'
import type { SerializableLocaleMessages } from '../../i18n/types'
import { modelSelectorZhCN, type ModelSelectorLocaleMessages } from './model-selector'

export type CoreLocaleMessages = SerializableLocaleMessages

export const zhCN = composeLocalePacks<ModelSelectorLocaleMessages>('zh-CN', [modelSelectorZhCN])

/** Complete built-in Core message shape for authoring a new locale pack. */
export type CoreStrictLocaleMessages = typeof zhCN.messages

export { modelSelectorZhCN }
export type { ModelSelectorLocaleMessages }
export default zhCN
