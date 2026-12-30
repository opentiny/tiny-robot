import { Directive, computed, effect, inject, input, isDevMode, signal, type Signal } from '@angular/core'
import { DEFAULT_LOCALE_VIEW, deriveLocaleView, type I18nSnapshot } from '@opentiny/tiny-robot-core/i18n'
import { TR_LOCALE_CONTEXT } from './tokens'
import type { TrConfigInput } from './types'

@Directive({
  selector: '[trConfig]',
  providers: [
    {
      provide: TR_LOCALE_CONTEXT,
      useFactory: (): Signal<I18nSnapshot> => inject(TrConfigDirective).localeView,
    },
  ],
})
export class TrConfigDirective {
  private readonly parentLocale = inject(TR_LOCALE_CONTEXT, { optional: true, skipSelf: true })
  private readonly externalRevision = signal(0)
  private warnedConflict = false

  readonly trConfig = input<TrConfigInput>(undefined)

  readonly localeView: Signal<I18nSnapshot> = computed<I18nSnapshot>(() => {
    const cfg = this.trConfig()
    if (cfg?.i18n) {
      if (
        isDevMode() &&
        !this.warnedConflict &&
        (cfg.locale !== undefined ||
          cfg.locales !== undefined ||
          cfg.messages !== undefined ||
          cfg.formats !== undefined ||
          cfg.fallbackLocale !== undefined ||
          cfg.fallbackMap !== undefined)
      ) {
        this.warnedConflict = true
        console.warn(
          '[TrConfigDirective] `i18n` is mutually exclusive with declarative locale options (`locale`, `locales`, `messages`, `formats`, `fallbackLocale`, `fallbackMap`). Using `i18n`.',
        )
      }
      void this.externalRevision()
      const base = cfg.i18n.getSnapshot()
      return cfg.dir !== undefined ? deriveLocaleView(base, { dir: cfg.dir }) : base
    }

    const parent = this.parentLocale ? this.parentLocale() : DEFAULT_LOCALE_VIEW
    if (!cfg) {
      return parent
    }

    return deriveLocaleView(parent, {
      locale: cfg.locale,
      locales: cfg.locales,
      messages: cfg.messages,
      dir: cfg.dir,
      formats: cfg.formats,
      fallbackLocale: cfg.fallbackLocale,
      fallbackMap: cfg.fallbackMap,
    })
  })

  constructor() {
    effect((onCleanup) => {
      const source = this.trConfig()?.i18n
      if (!source) {
        return
      }
      const unsubscribe = source.subscribe(() => {
        this.externalRevision.update((v) => v + 1)
      })
      // Always invalidate after subscribing so a snapshot cached before the effect ran cannot stay stale.
      this.externalRevision.update((v) => v + 1)
      // Release only our own subscription; never dispose externally owned I18nSource.
      onCleanup(() => {
        unsubscribe()
      })
    })
  }
}
