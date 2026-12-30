import { InjectionToken, Signal } from '@angular/core'
import type { LayoutMode, LayoutSide } from '@opentiny/tiny-robot-core/layout'

export interface LayoutContextValue {
  mode: Signal<LayoutMode>
  isOpen(side: LayoutSide): boolean
  toggle(side: LayoutSide): void
}

export const TR_LAYOUT_CONTEXT = new InjectionToken<LayoutContextValue>('TR_LAYOUT_CONTEXT')
