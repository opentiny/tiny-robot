import type { App } from 'vue'
import ConfigProvider from './index.vue'
import { createTinyRobotConfig } from './plugin'
import { useLocale } from './useLocale'

ConfigProvider.name = 'TrConfigProvider'

const install = function <T>(app: App<T>) {
  app.component(ConfigProvider.name!, ConfigProvider)
}

ConfigProvider.install = install

export default ConfigProvider as typeof ConfigProvider & { install: typeof install }
export { ConfigProvider, ConfigProvider as TrConfigProvider, createTinyRobotConfig, useLocale }
export { LOCALE_CONTEXT_KEY } from './constants'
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
  ConfigProviderDeclarativeOptions,
  ConfigProviderExternalOptions,
  ConfigProviderProps,
  TinyRobotConfigOptions,
  UseLocaleReturn,
} from './index.type'
