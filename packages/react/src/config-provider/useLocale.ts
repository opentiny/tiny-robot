import { withFallbackLocalePack, type LocaleView } from '@opentiny/tiny-robot-core/i18n'
import coreZhCN from '@opentiny/tiny-robot-core/locales/zh-CN'
import { useContext } from 'react'
import { LocaleContext } from './context'

/**
 * Strictly read-only hook returning the active scoped LocaleView snapshot.
 * Never exposes mutators such as `setLocale`.
 */
export function useLocale(): LocaleView {
  return withFallbackLocalePack(useContext(LocaleContext), coreZhCN)
}
