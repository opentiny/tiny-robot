import {
  withFallbackLocalePack,
  type LocaleListFormatOptions,
  type MessageParams,
  type RegisteredMessageKey,
} from '@opentiny/tiny-robot-core/i18n'
import { computed, inject } from 'vue'
import vueZhCN from '../locales/zh-CN'
import { LOCALE_CONTEXT_KEY, VUE_DEFAULT_LOCALE_VIEW } from './constants'
import type { UseLocaleReturn } from './index.type'

export function useLocale(): UseLocaleReturn {
  const injected = inject(LOCALE_CONTEXT_KEY, null)

  const view = computed(() => {
    const snap = injected ? injected.value : VUE_DEFAULT_LOCALE_VIEW
    return withFallbackLocalePack(snap, vueZhCN)
  })

  const locale = computed(() => view.value.locale)
  const formatLocale = computed(() => view.value.formatLocale)
  const dir = computed(() => view.value.dir)
  const resolvedDir = computed(() => view.value.resolvedDir)
  const domLang = computed(() => view.value.domLang)
  const domDir = computed(() => view.value.domDir)

  return Object.freeze({
    view,
    locale,
    formatLocale,
    dir,
    resolvedDir,
    domLang,
    domDir,
    t: (key: RegisteredMessageKey, params?: MessageParams) => view.value.t(key, params),
    hasMessage: (key: RegisteredMessageKey) => view.value.hasMessage(key),
    formatNumber: (value: number, options?: Intl.NumberFormatOptions) => view.value.formatNumber(value, options),
    formatDate: (value: Date | number | string, options?: Intl.DateTimeFormatOptions) =>
      view.value.formatDate(value, options),
    formatList: (values: readonly string[], options?: LocaleListFormatOptions) =>
      view.value.formatList(values, options),
  })
}
