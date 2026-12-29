import type { Component } from 'vue'
import ActionGroupScenario from './ActionGroupScenario.vue'
import BasePopperScenario from './BasePopperScenario.vue'
import BubbleScenario from './BubbleScenario.vue'
import DropdownMenuScenario from './DropdownMenuScenario.vue'
import FeedbackScenario from './FeedbackScenario.vue'
import AnchorScenario from './AnchorScenario.vue'
import AttachmentsScenario from './AttachmentsScenario.vue'
import DragOverlayScenario from './DragOverlayScenario.vue'
import IconButtonScenario from './IconButtonScenario.vue'
import InfrastructureScenario from './InfrastructureScenario.vue'
import LayoutScenario from './LayoutScenario.vue'
import LayoutAsideToggleScenario from './LayoutAsideToggleScenario.vue'
import LayoutProxyScrollbarScenario from './LayoutProxyScrollbarScenario.vue'
import ModelSelectorScenario from './ModelSelectorScenario.vue'
import SenderActionsScenario from './SenderActionsScenario.vue'
import SenderScenario from './SenderScenario.vue'
import ThemeProviderScenario from './ThemeProviderScenario.vue'

/**
 * Component harness scenario registry (`/?component=<name>`).
 * Uses a null-prototype object so inherited Object.prototype keys (e.g. `__proto__`) never resolve.
 * Register each component scenario here, starting with the existing Vue implementation.
 */
export const VUE_SCENARIOS: Record<string, Component> = Object.assign(Object.create(null), {
  infrastructure: InfrastructureScenario,
  bubble: BubbleScenario,
  layout: LayoutScenario,
  'layout-aside-toggle': LayoutAsideToggleScenario,
  'layout-proxy-scrollbar': LayoutProxyScrollbarScenario,
  'base-popper': BasePopperScenario,
  'dropdown-menu': DropdownMenuScenario,
  'action-group': ActionGroupScenario,
  feedback: FeedbackScenario,
  anchor: AnchorScenario,
  attachments: AttachmentsScenario,
  'drag-overlay': DragOverlayScenario,
  'icon-button': IconButtonScenario,
  'model-selector': ModelSelectorScenario,
  sender: SenderScenario,
  'sender-actions': SenderActionsScenario,
  'theme-provider': ThemeProviderScenario,
})
