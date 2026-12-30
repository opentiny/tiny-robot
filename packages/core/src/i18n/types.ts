export type Direction = 'ltr' | 'rtl' | 'auto' | 'inherit'
export type ResolvedDirection = 'ltr' | 'rtl'

export type MessageParams = Readonly<Record<string, unknown>>

export type PluralCategory = 'zero' | 'one' | 'two' | 'few' | 'many' | 'other'

export interface PluralForms {
  readonly zero?: string
  readonly one?: string
  readonly two?: string
  readonly few?: string
  readonly many?: string
  readonly other: string
}

export interface PluralMessage {
  readonly plural: string
  readonly type?: 'cardinal' | 'ordinal'
  readonly forms: PluralForms
}

export type SerializableMessage = string | PluralMessage

export interface LocaleListFormatOptions {
  localeMatcher?: 'lookup' | 'best fit'
  type?: 'conjunction' | 'disjunction' | 'unit'
  style?: 'long' | 'short' | 'narrow'
}

export interface MessageFormatContext {
  readonly locale: string
  readonly formatLocale: string
  readonly formatNumber: (value: number, options?: Intl.NumberFormatOptions) => string
  readonly formatDate: (value: Date | number | string, options?: Intl.DateTimeFormatOptions) => string
  readonly formatList: (values: readonly string[], options?: LocaleListFormatOptions) => string
}

export type MessageFunction = (params: MessageParams, ctx: MessageFormatContext) => string

export type RuntimeMessage = SerializableMessage | MessageFunction

export type MessageNode<TValue = RuntimeMessage> = TValue | MessageRecord<TValue>

export interface MessageRecord<TValue = RuntimeMessage> {
  readonly [key: string]: MessageNode<TValue>
}

export type LocaleMessages = MessageRecord<RuntimeMessage>
export type SerializableLocaleMessages = MessageRecord<SerializableMessage>

export interface LocaleMessageOverrides {
  readonly [key: string]: RuntimeMessage | LocaleMessageOverrides | undefined
}

export interface LocalePack<TMessages extends LocaleMessages = LocaleMessages> {
  readonly locale: string
  readonly messages: TMessages
  readonly dir?: Direction
}

/**
 * Fixed opt-in module augmentation entry point for strongly typed message keys.
 * Higher-level packages MUST NOT augment this interface as a side effect of default imports.
 */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface LocaleMessageRegistry {}

type DotJoin<Prefix extends string, Key extends string> = Prefix extends '' ? Key : `${Prefix}.${Key}`

export type MessageKeyOf<T, Prefix extends string = ''> = T extends RuntimeMessage
  ? Prefix
  : T extends readonly unknown[]
    ? never
    : T extends object
      ? {
          [K in Extract<keyof T, string>]: T[K] extends RuntimeMessage
            ? DotJoin<Prefix, K>
            : MessageKeyOf<T[K], DotJoin<Prefix, K>>
        }[Extract<keyof T, string>]
      : never

export type RegisteredMessageKey = keyof LocaleMessageRegistry extends never
  ? string
  : MessageKeyOf<LocaleMessageRegistry> | (string & {})

export type FallbackMap = Readonly<Record<string, string | readonly string[]>>

export type MissingKeyBehavior = 'key' | 'throw'

export interface I18nFormatOptions {
  readonly formatLocale?: string
  readonly timeZone?: string
  readonly now?: () => number
}

export interface TranslatorSnapshot {
  readonly version: number | string
  readonly locale?: string
  readonly resolve: (key: string, params?: MessageParams) => string | undefined
}

export interface TranslatorSource {
  readonly getSnapshot: () => TranslatorSnapshot
  readonly subscribe: (listener: () => void) => () => void
}

export interface LocaleView {
  readonly locale: string
  readonly formatLocale: string
  readonly dir: Direction
  readonly resolvedDir: ResolvedDirection | undefined
  readonly hasExplicitLocale: boolean
  readonly domLang: string | undefined
  readonly domDir: ResolvedDirection | undefined
  readonly timeZone: string | undefined
  readonly version: number
  readonly t: (key: RegisteredMessageKey, params?: MessageParams) => string
  readonly hasMessage: (key: RegisteredMessageKey) => boolean
  readonly formatNumber: (value: number, options?: Intl.NumberFormatOptions) => string
  readonly formatDate: (value: Date | number | string, options?: Intl.DateTimeFormatOptions) => string
  readonly formatList: (values: readonly string[], options?: LocaleListFormatOptions) => string
  readonly now: () => number
}

export type I18nSnapshot = LocaleView

export interface I18nSource {
  readonly getSnapshot: () => I18nSnapshot
  readonly subscribe: (listener: () => void) => () => void
}

export interface I18nStore extends I18nSource {
  readonly setLocale: (locale: string | LocalePack) => void
  readonly registerLocale: (pack: LocalePack) => void
  readonly setMessages: (locale: string, partialMessages: LocaleMessageOverrides) => void
  readonly clearMessages: (locale?: string) => void
  readonly setFormats: (options: I18nFormatOptions) => void
  readonly dispose: () => void
}

export interface CreateI18nStoreOptions {
  readonly locale?: string | LocalePack
  readonly locales?: readonly LocalePack[]
  readonly messages?: LocaleMessageOverrides
  readonly fallbackLocale?: string
  readonly fallbackMap?: FallbackMap
  readonly dir?: Direction
  readonly formats?: I18nFormatOptions
  readonly translator?: TranslatorSource
  readonly missingKeyBehavior?: MissingKeyBehavior
  readonly devWarnings?: boolean
  readonly defaultPacks?: readonly LocalePack[]
}

export interface DeriveLocaleViewOptions {
  readonly locale?: string | LocalePack
  readonly locales?: readonly LocalePack[]
  readonly messages?: LocaleMessageOverrides
  readonly dir?: Direction
  readonly formats?: I18nFormatOptions
  readonly translator?: TranslatorSnapshot
  readonly fallbackLocale?: string
  readonly fallbackMap?: FallbackMap
  readonly missingKeyBehavior?: MissingKeyBehavior
  readonly devWarnings?: boolean
}

export interface ComposeLocalePacksOptions {
  readonly dev?: boolean
  readonly dir?: Direction
}

export interface NormalizeLocaleOptions {
  readonly fallback?: string
  readonly source?: 'explicit' | 'dom'
  readonly devWarnings?: boolean
}

export interface NormalizedLocaleResult {
  readonly valid: boolean
  readonly baseLocale: string
  readonly formatLocale: string
}
