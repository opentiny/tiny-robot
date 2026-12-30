import type {
  LocaleListFormatOptions,
  MessageFormatContext,
  MessageParams,
  PluralMessage,
  RuntimeMessage,
} from './types'

const MAX_FORMATTER_CACHE_SIZE = 200
const PLACEHOLDER_REGEX = /\{([A-Za-z0-9_.-]+)\}/g
const EMPTY_PARAMS: MessageParams = Object.freeze({})

const pluralRulesCache = new Map<string, Intl.PluralRules>()
const numberFormatCache = new Map<string, Intl.NumberFormat>()
const dateTimeFormatCache = new Map<string, Intl.DateTimeFormat>()
const listFormatCache = new Map<string, Intl.ListFormat>()

function setBoundedCache<V>(cache: Map<string, V>, key: string, value: V): void {
  if (cache.size >= MAX_FORMATTER_CACHE_SIZE) {
    const oldestKey = cache.keys().next().value
    if (oldestKey !== undefined) {
      cache.delete(oldestKey)
    }
  }
  cache.set(key, value)
}

function stableOptionsKey(options: unknown): string | null {
  if (options === undefined) {
    return ''
  }
  if (typeof options !== 'object' || options === null) {
    return null
  }
  const proto = Object.getPrototypeOf(options)
  if (proto !== Object.prototype && proto !== null) {
    // Inherited properties are read by Intl constructors; bypass cache rather than colliding.
    return null
  }
  if (Object.getOwnPropertySymbols(options).length > 0) {
    return null
  }
  const keys = Object.getOwnPropertyNames(options).sort()
  if (keys.length === 0) {
    return ''
  }
  const entries: string[] = []
  for (const key of keys) {
    const desc = Object.getOwnPropertyDescriptor(options, key)
    if (!desc || !('value' in desc)) {
      // Accessor property may compute dynamic values; bypass cache.
      return null
    }
    const value = desc.value
    if (value === undefined) {
      continue
    }
    const valueType = typeof value
    if (valueType === 'object' || valueType === 'function' || valueType === 'symbol') {
      return null
    }
    const serializedValue = valueType === 'string' ? JSON.stringify(value) : String(value)
    entries.push(`${JSON.stringify(key)}=${valueType}:${serializedValue}`)
  }
  return entries.join('&')
}

function getPropertyDescriptor(target: object, prop: PropertyKey): PropertyDescriptor | undefined {
  let current: object | null = target
  while (current !== null) {
    const desc = Object.getOwnPropertyDescriptor(current, prop)
    if (desc) {
      return desc
    }
    current = Object.getPrototypeOf(current)
  }
  return undefined
}

function withDefaultTimeZone(
  options: Intl.DateTimeFormatOptions | undefined,
  defaultTimeZone: string | undefined,
): Intl.DateTimeFormatOptions | undefined {
  if (defaultTimeZone === undefined) {
    return options
  }
  if (options === undefined) {
    return { timeZone: defaultTimeZone }
  }
  if (typeof options !== 'object' || options === null) {
    return options
  }
  const callerTimeZone = options.timeZone
  if (callerTimeZone !== undefined) {
    const desc = getPropertyDescriptor(options, 'timeZone')
    if (desc && 'value' in desc) {
      return options
    }
    // `timeZone` came from an accessor; forward the first-read value without re-invoking the getter.
    const wrapped = Object.create(options) as Intl.DateTimeFormatOptions
    Object.defineProperty(wrapped, 'timeZone', {
      value: callerTimeZone,
      enumerable: true,
      configurable: true,
      writable: true,
    })
    return wrapped
  }
  const isPlainEnumerableData =
    stableOptionsKey(options) !== null && Object.getOwnPropertyNames(options).length === Object.keys(options).length
  if (isPlainEnumerableData) {
    return { ...options, timeZone: defaultTimeZone }
  }
  // Preserve inherited, non-enumerable, and accessor properties for Intl.DateTimeFormat.
  const wrapped = Object.create(options) as Intl.DateTimeFormatOptions
  Object.defineProperty(wrapped, 'timeZone', {
    value: defaultTimeZone,
    enumerable: true,
    configurable: true,
    writable: true,
  })
  return wrapped
}

function getPluralRules(locale: string, type: 'cardinal' | 'ordinal'): Intl.PluralRules {
  const key = `${locale}|${type}`
  let instance = pluralRulesCache.get(key)
  if (!instance) {
    instance = new Intl.PluralRules(locale, { type })
    setBoundedCache(pluralRulesCache, key, instance)
  }
  return instance
}

function getNumberFormat(locale: string, options?: Intl.NumberFormatOptions): Intl.NumberFormat {
  const optionsKey = stableOptionsKey(options)
  if (optionsKey === null) {
    return new Intl.NumberFormat(locale, options)
  }
  const key = `${locale}|${optionsKey}`
  let instance = numberFormatCache.get(key)
  if (!instance) {
    instance = new Intl.NumberFormat(locale, options)
    setBoundedCache(numberFormatCache, key, instance)
  }
  return instance
}

function getDateTimeFormat(locale: string, options?: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const optionsKey = stableOptionsKey(options)
  if (optionsKey === null) {
    return new Intl.DateTimeFormat(locale, options)
  }
  const key = `${locale}|${optionsKey}`
  let instance = dateTimeFormatCache.get(key)
  if (!instance) {
    instance = new Intl.DateTimeFormat(locale, options)
    setBoundedCache(dateTimeFormatCache, key, instance)
  }
  return instance
}

function getListFormat(locale: string, options?: LocaleListFormatOptions): Intl.ListFormat {
  const optionsKey = stableOptionsKey(options)
  if (optionsKey === null) {
    return new Intl.ListFormat(locale, options)
  }
  const key = `${locale}|${optionsKey}`
  let instance = listFormatCache.get(key)
  if (!instance) {
    instance = new Intl.ListFormat(locale, options)
    setBoundedCache(listFormatCache, key, instance)
  }
  return instance
}

export function isPluralMessage(value: unknown): value is PluralMessage {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false
  }
  const candidate = value as Partial<PluralMessage>
  return (
    typeof candidate.plural === 'string' &&
    typeof candidate.forms === 'object' &&
    candidate.forms !== null &&
    typeof candidate.forms.other === 'string'
  )
}

export function isRuntimeMessage(value: unknown): value is RuntimeMessage {
  return typeof value === 'string' || typeof value === 'function' || isPluralMessage(value)
}

export function interpolateMessage(template: string, params?: MessageParams): string {
  if (!params || !template.includes('{')) {
    return template
  }
  return template.replace(PLACEHOLDER_REGEX, (match, token: string) => {
    if (Object.prototype.hasOwnProperty.call(params, token)) {
      const value = params[token]
      if (value !== undefined && value !== null) {
        return String(value)
      }
    }
    return match
  })
}

export function resolvePluralTemplate(message: PluralMessage, matchedLocale: string, params?: MessageParams): string {
  const rawValue = params?.[message.plural]
  const numericValue = typeof rawValue === 'number' ? rawValue : Number(rawValue)
  const type = message.type ?? 'cardinal'

  if (!Number.isFinite(numericValue)) {
    return message.forms.other
  }

  // Plural category MUST be selected using the locale of the matched message (I18N-05).
  const category = getPluralRules(matchedLocale, type).select(numericValue)
  if (type === 'cardinal' && numericValue === 0 && message.forms.zero !== undefined) {
    return message.forms.zero
  }

  return message.forms[category] ?? message.forms.other
}

export function createIntlFormatters(formatLocale: string, defaultTimeZone?: string) {
  const formatNumber = (value: number, options?: Intl.NumberFormatOptions): string =>
    getNumberFormat(formatLocale, options).format(value)

  const formatDate = (value: Date | number | string, options?: Intl.DateTimeFormatOptions): string => {
    const date = value instanceof Date ? value : new Date(value)
    const effectiveOptions = withDefaultTimeZone(options, defaultTimeZone)
    return getDateTimeFormat(formatLocale, effectiveOptions).format(date)
  }

  const formatList = (values: readonly string[], options?: LocaleListFormatOptions): string =>
    getListFormat(formatLocale, options).format(values)

  return { formatNumber, formatDate, formatList }
}

export function formatRuntimeMessage(
  message: RuntimeMessage,
  matchedLocale: string,
  params: MessageParams | undefined,
  formatters: Pick<MessageFormatContext, 'formatLocale' | 'formatNumber' | 'formatDate' | 'formatList'>,
): string {
  if (typeof message === 'string') {
    return interpolateMessage(message, params)
  }
  if (typeof message === 'function') {
    return message(params ?? EMPTY_PARAMS, {
      locale: matchedLocale,
      formatLocale: formatters.formatLocale,
      formatNumber: formatters.formatNumber,
      formatDate: formatters.formatDate,
      formatList: formatters.formatList,
    })
  }
  const template = resolvePluralTemplate(message, matchedLocale, params)
  return interpolateMessage(template, params)
}
