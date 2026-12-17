import type { Component } from 'vue'
import ActionGroupScenario from './ActionGroupScenario.vue'
import BasePopperScenario from './BasePopperScenario.vue'
import DropdownMenuScenario from './DropdownMenuScenario.vue'
import FeedbackScenario from './FeedbackScenario.vue'
import IconButtonScenario from './IconButtonScenario.vue'
import InfrastructureScenario from './InfrastructureScenario.vue'
import ThemeProviderScenario from './ThemeProviderScenario.vue'

/**
 * Component harness scenario registry (`/?component=<name>`).
 * Uses a null-prototype object so inherited Object.prototype keys (e.g. `__proto__`) never resolve.
 * Register each component scenario here, starting with the existing Vue implementation.
 */
export const VUE_SCENARIOS: Record<string, Component> = Object.assign(Object.create(null), {
  infrastructure: InfrastructureScenario,
  'base-popper': BasePopperScenario,
  'dropdown-menu': DropdownMenuScenario,
  'action-group': ActionGroupScenario,
  feedback: FeedbackScenario,
  'icon-button': IconButtonScenario,
  'theme-provider': ThemeProviderScenario,
})
