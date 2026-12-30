import { composeLocalePacks } from '../../i18n/messages'
import type { SerializableLocaleMessages } from '../../i18n/types'
import { modelSelectorZhCN, type ModelSelectorLocaleMessages } from './model-selector'

export type CoreLocaleMessages = SerializableLocaleMessages

export const zhCN = composeLocalePacks<ModelSelectorLocaleMessages>('zh-CN', [modelSelectorZhCN])

export { modelSelectorZhCN }
export type { ModelSelectorLocaleMessages }
export default zhCN
