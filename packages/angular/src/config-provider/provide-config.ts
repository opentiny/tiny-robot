import {
  DestroyRef,
  computed,
  effect,
  inject,
  isDevMode,
  makeEnvironmentProviders,
  signal,
  untracked,
  type EnvironmentProviders,
  type Signal,
} from '@angular/core'
import { DEFAULT_LOCALE_VIEW, deriveLocaleView, type I18nSnapshot } from '@opentiny/tiny-robot-core/i18n'
import { TR_LOCALE_CONTEXT } from './tokens'
import type { TinyRobotConfigOptions } from './types'

function warnMutuallyExclusive(options: TinyRobotConfigOptions): void {
  if (!isDevMode() || !options.i18n) {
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
      '[TinyRobot Angular] `i18n` is mutually exclusive with declarative locale options (`locale`, `locales`, `messages`, `formats`, `fallbackLocale`, `fallbackMap`). Using `i18n`.',
    )
  }
}

/**
 * Provides application-scoped TinyRobot i18n configuration (no `providedIn: 'root'` process singleton).
 * Supports either a static config object or a reactive factory function reading Angular Signals.
 */
export function provideTinyRobotConfig(
  config: TinyRobotConfigOptions | (() => TinyRobotConfigOptions),
): EnvironmentProviders {
  return makeEnvironmentProviders([
    {
      provide: TR_LOCALE_CONTEXT,
      useFactory: (): Signal<I18nSnapshot> => {
        const destroyRef = inject(DestroyRef)

        if (typeof config === 'function') {
          const resolvedConfig = computed(() => config())
          const externalRevision = signal(0)
          let activeSource: TinyRobotConfigOptions['i18n']
          let unsubscribe: (() => void) | null = null
          let destroyed = false

          const syncSubscription = (source: TinyRobotConfigOptions['i18n']) => {
            if (destroyed || source === activeSource) {
              return
            }
            unsubscribe?.()
            unsubscribe = null
            activeSource = undefined
            if (source) {
              const nextUnsubscribe = source.subscribe(() => {
                externalRevision.update((v) => v + 1)
              })
              unsubscribe = nextUnsubscribe
              activeSource = source
              // Always invalidate after subscribing so a snapshot cached before the effect ran cannot stay stale.
              externalRevision.update((v) => v + 1)
            }
          }

          // Subscribe outside computed() so sources that notify synchronously during subscribe()
          // never trigger Angular NG0600 (signal write inside computed).
          syncSubscription(untracked(() => config()).i18n)

          effect(() => {
            const nextSource = resolvedConfig().i18n
            untracked(() => syncSubscription(nextSource))
          })

          destroyRef.onDestroy(() => {
            destroyed = true
            unsubscribe?.()
            unsubscribe = null
            activeSource = undefined
          })

          return computed<I18nSnapshot>(() => {
            const resolved = resolvedConfig()
            warnMutuallyExclusive(resolved)
            if (resolved.i18n) {
              void externalRevision()
              const base = resolved.i18n.getSnapshot()
              return resolved.dir !== undefined ? deriveLocaleView(base, { dir: resolved.dir }) : base
            }
            return deriveLocaleView(DEFAULT_LOCALE_VIEW, {
              locale: resolved.locale,
              locales: resolved.locales,
              messages: resolved.messages,
              dir: resolved.dir,
              formats: resolved.formats,
              fallbackLocale: resolved.fallbackLocale,
              fallbackMap: resolved.fallbackMap,
            })
          })
        }

        warnMutuallyExclusive(config)

        if (config.i18n) {
          const source = config.i18n
          const snapshotSignal = signal<I18nSnapshot>(DEFAULT_LOCALE_VIEW)
          const unsubscribe = source.subscribe(() => {
            snapshotSignal.set(source.getSnapshot())
          })
          // Read after subscribe() succeeds so sources initializing state inside subscribe() are reflected.
          snapshotSignal.set(source.getSnapshot())
          // Release only our own subscription; never dispose externally owned I18nSource.
          destroyRef.onDestroy(() => {
            unsubscribe()
          })
          return computed<I18nSnapshot>(() => {
            const base = snapshotSignal()
            return config.dir !== undefined ? deriveLocaleView(base, { dir: config.dir }) : base
          })
        }

        const staticView = deriveLocaleView(DEFAULT_LOCALE_VIEW, {
          locale: config.locale,
          locales: config.locales,
          messages: config.messages,
          dir: config.dir,
          formats: config.formats,
          fallbackLocale: config.fallbackLocale,
          fallbackMap: config.fallbackMap,
        })
        return computed<I18nSnapshot>(() => staticView)
      },
    },
  ])
}
