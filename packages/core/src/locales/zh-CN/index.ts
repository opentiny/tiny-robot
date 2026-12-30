import { composeLocalePacks } from '../../i18n/messages'
import type { LocalePack } from '../../i18n/types'
import { modelSelectorZhCN, type ModelSelectorLocaleMessages } from './model-selector'

export type CoreLocaleMessages = ModelSelectorLocaleMessages

export const zhCN: LocalePack<CoreLocaleMessages> = composeLocalePacks<CoreLocaleMessages>('zh-CN', [modelSelectorZhCN])

export { modelSelectorZhCN }
export type { ModelSelectorLocaleMessages }
export default zhCN
