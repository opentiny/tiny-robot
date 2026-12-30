import { DEFAULT_LOCALE_VIEW, type I18nSnapshot } from '@opentiny/tiny-robot-core/i18n'
import { createContext } from 'react'

export const LocaleContext = createContext<I18nSnapshot>(DEFAULT_LOCALE_VIEW)
LocaleContext.displayName = 'TinyRobotLocaleContext'
