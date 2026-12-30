import { composeLocalePacks } from '../../i18n/messages'
import type { LocalePack } from '../../i18n/types'
import type { CoreLocaleMessages } from '../zh-CN'
import { modelSelectorEnUS } from './model-selector'

export const enUS: LocalePack<CoreLocaleMessages> = composeLocalePacks<CoreLocaleMessages>('en-US', [modelSelectorEnUS])

export { modelSelectorEnUS }
export default enUS
