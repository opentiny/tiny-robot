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
    const snapshotRef = shallowRef<I18nSnapshot | null>(null)
    let unsubscribe: (() => void) | null = null
    let cleaned = false

    const releaseSubscription = () => {
      const unsub = unsubscribe
      unsubscribe = null
      unsub?.()
    }

    const subscribe = () => {
      if (cleaned || unsubscribe) return
      let subscribing = true
      const unsub = source.subscribe(() => {
        // Ignore synchronous notifications until subscribe() returns so a throwing getSnapshot()
        // is handled below after the unsubscribe handle is stored and cannot leak the listener.
        if (cleaned || subscribing) return
        snapshotRef.value = source.getSnapshot()
      })
      subscribing = false
      unsubscribe = unsub
      try {
        // Read after subscribe() succeeds so sources initializing state during subscribe() are reflected.
        snapshotRef.value = source.getSnapshot()
      } catch (error) {
        releaseSubscription()
        throw error
      }
    }

    const cleanup = () => {
      if (cleaned) return
      cleaned = true
      releaseSubscription()
    }

    const viewRef = computed<I18nSnapshot>(() => {
      const base = withFallbackLocalePack(snapshotRef.value ?? source.getSnapshot(), vueZhCN)
      return options.dir !== undefined ? deriveLocaleView(base, { dir: options.dir }) : base
    })

    app.provide(LOCALE_CONTEXT_KEY, viewRef)

    // Defer external subscription until client mount so SSR renderToString never leaks listeners.
    if ((app as { _container?: unknown })._container) {
      subscribe()
    } else {
      const originalMount = app.mount
      app.mount = (...args) => {
        try {
          subscribe()
          return originalMount.apply(app, args)
        } catch (error) {
          // Roll back only this failed mount attempt so retrying mount on the same app can still subscribe.
          releaseSubscription()
          throw error
        }
      }
    }

    const originalUnmount = app.unmount
    app.unmount = (...args) => {
      try {
        cleanup()
      } finally {
        originalUnmount.apply(app, args)
      }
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
