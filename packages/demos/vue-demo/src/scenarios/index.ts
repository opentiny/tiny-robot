import type { Component } from 'vue'
import AnchorScenario from './AnchorScenario.vue'
import AttachmentsScenario from './AttachmentsScenario.vue'
import DragOverlayScenario from './DragOverlayScenario.vue'
import IconButtonScenario from './IconButtonScenario.vue'
import InfrastructureScenario from './InfrastructureScenario.vue'
import ModelSelectorScenario from './ModelSelectorScenario.vue'
import ThemeProviderScenario from './ThemeProviderScenario.vue'

/**
 * Component harness scenario registry (`/?component=<name>`).
 * Uses a null-prototype object so inherited Object.prototype keys (e.g. `__proto__`) never resolve.
 * Register each component scenario here, starting with the existing Vue implementation.
 */
export const VUE_SCENARIOS: Record<string, Component> = Object.assign(Object.create(null), {
  infrastructure: InfrastructureScenario,
  anchor: AnchorScenario,
  attachments: AttachmentsScenario,
  'drag-overlay': DragOverlayScenario,
  'icon-button': IconButtonScenario,
  'model-selector': ModelSelectorScenario,
  'theme-provider': ThemeProviderScenario,
})
