import { composeLocalePacks } from '../../i18n/messages'
import type { ModelSelectorLocaleMessages } from '../zh-CN'
import { modelSelectorEnUS } from './model-selector'

export const enUS = composeLocalePacks<ModelSelectorLocaleMessages>('en-US', [modelSelectorEnUS])

export { modelSelectorEnUS }
export default enUS
