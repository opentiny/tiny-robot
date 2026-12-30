import type { ComponentType } from 'react'
import { IconButtonScenario } from './IconButtonScenario'
import { InfrastructureScenario } from './InfrastructureScenario'
import { AnchorScenario } from './AnchorScenario'
import { ModelSelectorScenario } from './ModelSelectorScenario'
import { LayoutScenario } from './LayoutScenario'
import { LayoutAsideToggleScenario } from './LayoutAsideToggleScenario'
import { LayoutProxyScrollbarScenario } from './LayoutProxyScrollbarScenario'
import { AttachmentsScenario } from './AttachmentsScenario'
import { DragOverlayScenario } from './DragOverlayScenario'
import { ThemeProviderScenario } from './ThemeProviderScenario'

/**
 * Component harness scenario registry (`/?component=<name>`).
 * Uses a null-prototype object so inherited Object.prototype keys (e.g. `__proto__`) never resolve.
 * Register each migrated multi-framework component here so `App.tsx` stays untouched.
 */
export const REACT_SCENARIOS: Record<string, ComponentType> = Object.assign(Object.create(null), {
  infrastructure: InfrastructureScenario,
  anchor: AnchorScenario,
  'model-selector': ModelSelectorScenario,
  layout: LayoutScenario,
  'layout-aside-toggle': LayoutAsideToggleScenario,
  'layout-proxy-scrollbar': LayoutProxyScrollbarScenario,
  attachments: AttachmentsScenario,
  'drag-overlay': DragOverlayScenario,
  'icon-button': IconButtonScenario,
  'theme-provider': ThemeProviderScenario,
})
