import { InjectionToken, type Signal } from '@angular/core'
import type { I18nSnapshot } from '@opentiny/tiny-robot-core/i18n'

export const TR_LOCALE_CONTEXT = new InjectionToken<Signal<I18nSnapshot>>('TR_LOCALE_CONTEXT')
