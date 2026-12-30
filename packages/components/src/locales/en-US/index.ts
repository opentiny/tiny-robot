import { composeLocalePacks, type LocalePack } from '@opentiny/tiny-robot-core/i18n'
import coreEnUS from '@opentiny/tiny-robot-core/locales/en-US'
import type { TinyRobotLocaleMessages } from '../zh-CN/index.js'

export const enUS: LocalePack<TinyRobotLocaleMessages> = composeLocalePacks<TinyRobotLocaleMessages>('en-US', [
  coreEnUS,
])

export default enUS
