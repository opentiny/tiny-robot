import { DEFAULT_LOCALE_VIEW, deriveLocaleView, type I18nSnapshot } from '@opentiny/tiny-robot-core/i18n'
import { useCallback, useContext, useEffect, useMemo, useRef, useSyncExternalStore } from 'react'
import { LocaleContext } from './context'
import type { ConfigProviderProps } from './types'

declare const process: { env?: { NODE_ENV?: string } } | undefined

function isDevEnvironment(): boolean {
  return typeof process !== 'undefined' && process?.env != null && process.env.NODE_ENV !== 'production'
}

export function ConfigProvider(props: ConfigProviderProps) {
  const { locale, locales, messages, dir, formats, fallbackLocale, fallbackMap, i18n, children } = props
  const parentSnapshot = useContext(LocaleContext)
  const warnedConflictRef = useRef(false)

  const subscribe = useCallback((listener: () => void) => (i18n ? i18n.subscribe(listener) : () => undefined), [i18n])
  const getSnapshot = useCallback(() => (i18n ? i18n.getSnapshot() : DEFAULT_LOCALE_VIEW), [i18n])
  const externalSnapshot = useSyncExternalStore(subscribe, getSnapshot, getSnapshot)

  const hasConflict = Boolean(
    i18n &&
    (locale !== undefined ||
      locales !== undefined ||
      messages !== undefined ||
      formats !== undefined ||
      fallbackLocale !== undefined ||
      fallbackMap !== undefined),
  )

  useEffect(() => {
    if (isDevEnvironment() && hasConflict && !warnedConflictRef.current) {
      warnedConflictRef.current = true
      console.warn(
        '[TinyRobot ConfigProvider] `i18n` is mutually exclusive with declarative locale props (`locale`, `locales`, `messages`, `formats`, `fallbackLocale`, `fallbackMap`). Using `i18n`.',
      )
    }
  }, [hasConflict])

  const currentSnapshot = useMemo<I18nSnapshot>(() => {
    if (i18n) {
      return dir !== undefined ? deriveLocaleView(externalSnapshot, { dir }) : externalSnapshot
    }
    return deriveLocaleView(parentSnapshot, {
      locale,
      locales,
      messages,
      dir,
      formats,
      fallbackLocale,
      fallbackMap,
    })
  }, [i18n, externalSnapshot, parentSnapshot, locale, locales, messages, dir, formats, fallbackLocale, fallbackMap])

  return <LocaleContext.Provider value={currentSnapshot}>{children}</LocaleContext.Provider>
}

export const TrConfigProvider = ConfigProvider
export default ConfigProvider
