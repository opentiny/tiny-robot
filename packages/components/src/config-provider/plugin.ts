import { deriveLocaleView, withFallbackLocalePack, type I18nSnapshot } from '@opentiny/tiny-robot-core/i18n'
import { computed, shallowRef, type App, type Plugin } from 'vue'
import vueZhCN from '../locales/zh-CN'
import { LOCALE_CONTEXT_KEY, VUE_DEFAULT_LOCALE_VIEW } from './constants'
import type { TinyRobotConfigOptions } from './index.type'

function warnMutuallyExclusiveOptions(options: TinyRobotConfigOptions): void {
  if (!import.meta.env.DEV || !options.i18n) {
    return
  }
  const hasDeclarative =
    options.locale !== undefined ||
    options.locales !== undefined ||
    options.messages !== undefined ||
    options.formats !== undefined ||
    options.fallbackLocale !== undefined ||
    options.fallbackMap !== undefined
  if (hasDeclarative) {
    console.warn(
      '[TrConfigProvider] `i18n` is mutually exclusive with declarative locale props (`locale`, `locales`, `messages`, `formats`, `fallbackLocale`, `fallbackMap`). Using `i18n`.',
    )
  }
}

export function provideTinyRobotConfigOnApp<T>(app: App<T>, options: TinyRobotConfigOptions): () => void {
  warnMutuallyExclusiveOptions(options)

  if (options.i18n) {
    const source = options.i18n
    const snapshotRef = shallowRef<I18nSnapshot>(VUE_DEFAULT_LOCALE_VIEW)
    const unsubscribe = source.subscribe(() => {
      snapshotRef.value = source.getSnapshot()
    })
    // Read after subscribe() succeeds so sources initializing state during subscribe() are reflected.
    snapshotRef.value = source.getSnapshot()

    const viewRef = computed<I18nSnapshot>(() => {
      const base = withFallbackLocalePack(snapshotRef.value, vueZhCN)
      return options.dir !== undefined ? deriveLocaleView(base, { dir: options.dir }) : base
    })

    app.provide(LOCALE_CONTEXT_KEY, viewRef)

    let cleaned = false
    const cleanup = () => {
      if (cleaned) return
      cleaned = true
      unsubscribe()
    }

    const originalUnmount = app.unmount
    app.unmount = (...args) => {
      cleanup()
      return originalUnmount.apply(app, args)
    }

    return cleanup
  }

  const staticView = deriveLocaleView(VUE_DEFAULT_LOCALE_VIEW, {
    locale: options.locale,
    locales: options.locales,
    messages: options.messages,
    dir: options.dir,
    formats: options.formats,
    fallbackLocale: options.fallbackLocale,
    fallbackMap: options.fallbackMap,
  })
  const viewRef = computed<I18nSnapshot>(() => staticView)
  app.provide(LOCALE_CONTEXT_KEY, viewRef)

  return () => undefined
}

export function createTinyRobotConfig(options: TinyRobotConfigOptions): Plugin {
  return {
    install(app) {
      provideTinyRobotConfigOnApp(app, options)
    },
  }
}
