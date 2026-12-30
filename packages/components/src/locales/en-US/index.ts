import { composeLocalePacks } from '@opentiny/tiny-robot-core/i18n'
import coreEnUS from '@opentiny/tiny-robot-core/locales/en-US'

export const enUS = composeLocalePacks<typeof coreEnUS.messages>('en-US', [coreEnUS])

export default enUS
