export { injectLocale } from './inject-locale'
export { provideTinyRobotConfig } from './provide-config'
export { TR_LOCALE_CONTEXT } from './tokens'
export { TrConfigDirective } from './tr-config.directive'
export {
  composeLocalePacks,
  createI18nStore,
  deriveLocaleView,
  loadAndActivateLocale,
} from '@opentiny/tiny-robot-core/i18n'
export type {
  Direction,
  FallbackMap,
  I18nFormatOptions,
  I18nSnapshot,
  I18nSource,
  I18nStore,
  LocaleMessageOverrides,
  LocaleMessages,
  LocalePack,
  LocaleView,
  MessageParams,
  ResolvedDirection,
} from '@opentiny/tiny-robot-core/i18n'
export type {
  TinyRobotConfigDeclarativeOptions,
  TinyRobotConfigExternalOptions,
  TinyRobotConfigOptions,
  TrConfigInput,
} from './types'
