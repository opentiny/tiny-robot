import type {
  Direction,
  FallbackMap,
  I18nFormatOptions,
  I18nSource,
  LocaleListFormatOptions,
  LocaleMessageOverrides,
  LocalePack,
  LocaleView,
  MessageParams,
  RegisteredMessageKey,
  ResolvedDirection,
} from '@opentiny/tiny-robot-core/i18n'
import type { ComputedRef } from 'vue'

export interface ConfigProviderDeclarativeOptions {
  locale?: string | LocalePack
  locales?: readonly LocalePack[]
  messages?: LocaleMessageOverrides
  dir?: Direction
  formats?: I18nFormatOptions
  fallbackLocale?: string
  fallbackMap?: FallbackMap
  i18n?: undefined
}

export interface ConfigProviderExternalOptions {
  i18n: I18nSource
  dir?: Direction
  locale?: undefined
  locales?: undefined
  messages?: undefined
  formats?: undefined
  fallbackLocale?: undefined
  fallbackMap?: undefined
}

export type TinyRobotConfigOptions = ConfigProviderDeclarativeOptions | ConfigProviderExternalOptions

export interface ConfigProviderProps {
  locale?: string | LocalePack
  locales?: readonly LocalePack[]
  messages?: LocaleMessageOverrides
  dir?: Direction
  formats?: I18nFormatOptions
  fallbackLocale?: string
  fallbackMap?: FallbackMap
  i18n?: I18nSource
}

export interface UseLocaleReturn {
  readonly view: ComputedRef<LocaleView>
  readonly locale: ComputedRef<string>
  readonly formatLocale: ComputedRef<string>
  readonly dir: ComputedRef<Direction>
  readonly resolvedDir: ComputedRef<ResolvedDirection | undefined>
  readonly domLang: ComputedRef<string | undefined>
  readonly domDir: ComputedRef<ResolvedDirection | undefined>
  readonly t: (key: RegisteredMessageKey, params?: MessageParams) => string
  readonly hasMessage: (key: RegisteredMessageKey) => boolean
  readonly formatNumber: (value: number, options?: Intl.NumberFormatOptions) => string
  readonly formatDate: (value: Date | number | string, options?: Intl.DateTimeFormatOptions) => string
  readonly formatList: (values: readonly string[], options?: LocaleListFormatOptions) => string
}
