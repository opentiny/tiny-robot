import { composeLocalePacks } from '../../i18n/messages'
import type { LocalePack, SerializableLocaleMessages } from '../../i18n/types'

export type CoreLocaleMessages = SerializableLocaleMessages

export const zhCN: LocalePack<CoreLocaleMessages> = composeLocalePacks<CoreLocaleMessages>('zh-CN', [])

export default zhCN
