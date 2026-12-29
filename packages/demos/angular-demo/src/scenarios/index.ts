import type { Type } from '@angular/core'
import { IconButtonScenarioComponent } from './icon-button-scenario.component'
import { InfrastructureScenarioComponent } from './infrastructure-scenario.component'
import { AnchorScenarioComponent } from './anchor-scenario.component'
import { ModelSelectorScenarioComponent } from './model-selector-scenario.component'
import { LayoutScenarioComponent } from './layout-scenario.component'
import { LayoutAsideToggleScenarioComponent } from './layout-aside-toggle-scenario.component'
import { LayoutProxyScrollbarScenarioComponent } from './layout-proxy-scrollbar-scenario.component'
import { AttachmentsScenarioComponent } from './attachments-scenario.component'
import { DragOverlayScenarioComponent } from './drag-overlay-scenario.component'
import { ThemeProviderScenarioComponent } from './theme-provider-scenario.component'

/**
 * Component harness scenario registry (`/?component=<name>`).
 * Uses a null-prototype object so inherited Object.prototype keys (e.g. `__proto__`) never resolve.
 * Register each migrated multi-framework component here so `app.component.ts` stays untouched.
 */
export const ANGULAR_SCENARIOS: Record<string, Type<unknown>> = Object.assign(Object.create(null), {
  infrastructure: InfrastructureScenarioComponent,
  anchor: AnchorScenarioComponent,
  'model-selector': ModelSelectorScenarioComponent,
  layout: LayoutScenarioComponent,
  'layout-aside-toggle': LayoutAsideToggleScenarioComponent,
  'layout-proxy-scrollbar': LayoutProxyScrollbarScenarioComponent,
  attachments: AttachmentsScenarioComponent,
  'drag-overlay': DragOverlayScenarioComponent,
  'icon-button': IconButtonScenarioComponent,
  'theme-provider': ThemeProviderScenarioComponent,
})
