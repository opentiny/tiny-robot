import { composeLocalePacks } from '../../i18n/messages'
import type { LocalePack } from '../../i18n/types'
import type { CoreLocaleMessages } from '../zh-CN'

export const enUS: LocalePack<CoreLocaleMessages> = composeLocalePacks<CoreLocaleMessages>('en-US', [])

export default enUS
