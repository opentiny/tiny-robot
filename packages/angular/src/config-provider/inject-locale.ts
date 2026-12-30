import { computed, inject, type Signal } from '@angular/core'
import { DEFAULT_LOCALE_VIEW, type LocaleView } from '@opentiny/tiny-robot-core/i18n'
import { TR_LOCALE_CONTEXT } from './tokens'

const DEFAULT_LOCALE_SIGNAL: Signal<LocaleView> = computed(() => DEFAULT_LOCALE_VIEW)

/**
 * Strictly read-only Signal accessor for the active TinyRobot locale scope.
 * Never exposes mutators such as `setLocale`.
 */
export function injectLocale(): Signal<LocaleView> {
  return inject(TR_LOCALE_CONTEXT, { optional: true }) ?? DEFAULT_LOCALE_SIGNAL
}
