import type {
  Direction,
  FallbackMap,
  I18nFormatOptions,
  I18nSource,
  LocaleMessageOverrides,
  LocalePack,
} from '@opentiny/tiny-robot-core/i18n'
import type { ReactNode } from 'react'

export interface ConfigProviderDeclarativeProps {
  locale?: string | LocalePack
  locales?: readonly LocalePack[]
  messages?: LocaleMessageOverrides
  dir?: Direction
  formats?: I18nFormatOptions
  fallbackLocale?: string
  fallbackMap?: FallbackMap
  i18n?: undefined
  children?: ReactNode
}

export interface ConfigProviderExternalProps {
  i18n: I18nSource
  dir?: Direction
  locale?: undefined
  locales?: undefined
  messages?: undefined
  formats?: undefined
  fallbackLocale?: undefined
  fallbackMap?: undefined
  children?: ReactNode
}

export type ConfigProviderProps = ConfigProviderDeclarativeProps | ConfigProviderExternalProps
