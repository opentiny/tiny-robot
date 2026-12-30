export type VanillaDirection = 'ltr' | 'rtl' | 'auto' | 'inherit'
export type VanillaResolvedDirection = 'ltr' | 'rtl'

export type VanillaMessageParams = Readonly<Record<string, unknown>>

export interface VanillaPluralForms {
  readonly zero?: string
  readonly one?: string
  readonly two?: string
  readonly few?: string
  readonly many?: string
  readonly other: string
}

export interface VanillaPluralMessage {
  readonly plural: string
  readonly type?: 'cardinal' | 'ordinal'
  readonly forms: VanillaPluralForms
}

export interface VanillaLocaleListFormatOptions {
  localeMatcher?: 'lookup' | 'best fit'
  type?: 'conjunction' | 'disjunction' | 'unit'
  style?: 'long' | 'short' | 'narrow'
}

export interface VanillaMessageFormatContext {
  readonly locale: string
  readonly formatLocale: string
  readonly formatNumber: (value: number, options?: Intl.NumberFormatOptions) => string
  readonly formatDate: (value: Date | number | string, options?: Intl.DateTimeFormatOptions) => string
  readonly formatList: (values: readonly string[], options?: VanillaLocaleListFormatOptions) => string
}

export type VanillaMessageFunction = (params: VanillaMessageParams, ctx: VanillaMessageFormatContext) => string
export type VanillaRuntimeMessage = string | VanillaPluralMessage | VanillaMessageFunction

export interface VanillaLocaleMessages {
  readonly [key: string]: VanillaRuntimeMessage | VanillaLocaleMessages
}

export interface VanillaLocaleMessageOverrides {
  readonly [key: string]: VanillaRuntimeMessage | VanillaLocaleMessageOverrides | undefined
}

export interface VanillaLocalePack<TMessages extends VanillaLocaleMessages = VanillaLocaleMessages> {
  readonly locale: string
  readonly messages: TMessages
  readonly dir?: VanillaDirection
}

export type VanillaFallbackMap = Readonly<Record<string, string | readonly string[]>>

export interface VanillaI18nFormatOptions {
  readonly formatLocale?: string
  readonly timeZone?: string
  readonly now?: () => number
}

export interface VanillaLocaleView {
  readonly locale: string
  readonly formatLocale: string
  readonly dir: VanillaDirection
  readonly resolvedDir: VanillaResolvedDirection | undefined
  readonly hasExplicitLocale: boolean
  readonly domLang: string | undefined
  readonly domDir: VanillaResolvedDirection | undefined
  readonly timeZone: string | undefined
  readonly version: number
  readonly t: (key: string, params?: VanillaMessageParams) => string
  readonly hasMessage: (key: string) => boolean
  readonly formatNumber: (value: number, options?: Intl.NumberFormatOptions) => string
  readonly formatDate: (value: Date | number | string, options?: Intl.DateTimeFormatOptions) => string
  readonly formatList: (values: readonly string[], options?: VanillaLocaleListFormatOptions) => string
  readonly now: () => number
}

export type VanillaI18nSnapshot = VanillaLocaleView

export interface VanillaI18nSource {
  readonly getSnapshot: () => VanillaI18nSnapshot
  readonly subscribe: (listener: () => void) => () => void
}

export interface VanillaI18nStore extends VanillaI18nSource {
  readonly setLocale: (locale: string | VanillaLocalePack) => void
  readonly registerLocale: (pack: VanillaLocalePack) => void
  readonly setMessages: (locale: string, partialMessages: VanillaLocaleMessageOverrides) => void
  readonly clearMessages: (locale?: string) => void
  readonly setFormats: (options: VanillaI18nFormatOptions) => void
  readonly dispose: () => void
}

export interface VanillaCreateI18nStoreOptions {
  readonly locale?: string | VanillaLocalePack
  readonly locales?: readonly VanillaLocalePack[]
  readonly messages?: VanillaLocaleMessageOverrides
  readonly fallbackLocale?: string
  readonly fallbackMap?: VanillaFallbackMap
  readonly dir?: VanillaDirection
  readonly formats?: VanillaI18nFormatOptions
  readonly missingKeyBehavior?: 'key' | 'throw'
  readonly devWarnings?: boolean
  readonly defaultPacks?: readonly VanillaLocalePack[]
}

export interface VanillaLocaleExplicitConfig {
  readonly locale: string | VanillaLocalePack
  readonly locales?: readonly VanillaLocalePack[]
  readonly messages?: VanillaLocaleMessageOverrides
  readonly dir?: VanillaDirection
  readonly formats?: VanillaI18nFormatOptions
  readonly fallbackLocale?: string
  readonly fallbackMap?: VanillaFallbackMap
  readonly source?: undefined
  readonly i18n?: undefined
}

export interface VanillaLocaleDocumentConfig {
  readonly source: 'document'
  readonly locales?: readonly VanillaLocalePack[]
  readonly messages?: VanillaLocaleMessageOverrides
  readonly dir?: VanillaDirection
  readonly formats?: VanillaI18nFormatOptions
  readonly fallbackLocale?: string
  readonly fallbackMap?: VanillaFallbackMap
  readonly locale?: undefined
  readonly i18n?: undefined
}

export interface VanillaLocaleExternalConfig {
  readonly i18n: VanillaI18nSource
  readonly dir?: VanillaDirection
  readonly locale?: undefined
  readonly source?: undefined
  readonly locales?: undefined
  readonly messages?: undefined
  readonly formats?: undefined
  readonly fallbackLocale?: undefined
  readonly fallbackMap?: undefined
}

export type VanillaLocaleConfig =
  VanillaLocaleExplicitConfig | VanillaLocaleDocumentConfig | VanillaLocaleExternalConfig
