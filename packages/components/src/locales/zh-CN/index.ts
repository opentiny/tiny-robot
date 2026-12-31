import { composeLocalePacks } from '@opentiny/tiny-robot-core/i18n'
import coreZhCN, { type CoreLocaleMessages } from '@opentiny/tiny-robot-core/locales/zh-CN'

export type TinyRobotLocaleMessages = CoreLocaleMessages

export const zhCN = composeLocalePacks<typeof coreZhCN.messages>('zh-CN', [coreZhCN])

/** Complete built-in Vue message shape for authoring a new locale pack. */
export type TinyRobotStrictLocaleMessages = typeof zhCN.messages

export default zhCN
