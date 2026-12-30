import type {
  Direction,
  FallbackMap,
  I18nFormatOptions,
  I18nSource,
  LocaleMessageOverrides,
  LocalePack,
} from '@opentiny/tiny-robot-core/i18n'

export interface TinyRobotConfigDeclarativeOptions {
  readonly locale?: string | LocalePack
  readonly locales?: readonly LocalePack[]
  readonly messages?: LocaleMessageOverrides
  readonly dir?: Direction
  readonly formats?: I18nFormatOptions
  readonly fallbackLocale?: string
  readonly fallbackMap?: FallbackMap
  readonly i18n?: undefined
}

export interface TinyRobotConfigExternalOptions {
  readonly i18n: I18nSource
  readonly dir?: Direction
  readonly locale?: undefined
  readonly locales?: undefined
  readonly messages?: undefined
  readonly formats?: undefined
  readonly fallbackLocale?: undefined
  readonly fallbackMap?: undefined
}

export type TinyRobotConfigOptions = TinyRobotConfigDeclarativeOptions | TinyRobotConfigExternalOptions

export type TrConfigInput = TinyRobotConfigOptions | undefined
