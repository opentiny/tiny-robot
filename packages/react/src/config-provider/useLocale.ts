import type { LocaleView } from '@opentiny/tiny-robot-core/i18n'
import { useContext } from 'react'
import { LocaleContext } from './context'

/**
 * Strictly read-only hook returning the active scoped LocaleView snapshot.
 * Never exposes mutators such as `setLocale`.
 */
export function useLocale(): LocaleView {
  return useContext(LocaleContext)
}
