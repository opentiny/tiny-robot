import { composeLocalePacks } from '@opentiny/tiny-robot-core/i18n'
import coreZhCN, { type CoreLocaleMessages } from '@opentiny/tiny-robot-core/locales/zh-CN'

export type TinyRobotLocaleMessages = CoreLocaleMessages

export const zhCN = composeLocalePacks<typeof coreZhCN.messages>('zh-CN', [coreZhCN])

export default zhCN
