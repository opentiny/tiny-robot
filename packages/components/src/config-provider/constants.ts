import { createDefaultLocaleView, type I18nSnapshot } from '@opentiny/tiny-robot-core/i18n'
import type { ComputedRef, InjectionKey } from 'vue'
import vueZhCN from '../locales/zh-CN'

export const LOCALE_CONTEXT_KEY: InjectionKey<ComputedRef<I18nSnapshot>> = Symbol('@opentiny/tiny-robot/locale-context')

export const VUE_DEFAULT_LOCALE_VIEW: I18nSnapshot = createDefaultLocaleView(vueZhCN)
