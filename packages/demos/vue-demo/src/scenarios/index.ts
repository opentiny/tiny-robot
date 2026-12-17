import type { Component } from 'vue'
import ActionGroupScenario from './ActionGroupScenario.vue'
import BasePopperScenario from './BasePopperScenario.vue'
import DropdownMenuScenario from './DropdownMenuScenario.vue'
import FeedbackScenario from './FeedbackScenario.vue'
import InfrastructureScenario from './InfrastructureScenario.vue'

/**
 * Component harness scenario registry (`/?component=<name>`).
 * Uses a null-prototype object so inherited Object.prototype keys (e.g. `__proto__`) never resolve.
 * Register each migrated multi-framework component here so `App.vue` stays untouched.
 */
export const VUE_SCENARIOS: Record<string, Component> = Object.assign(Object.create(null), {
  infrastructure: InfrastructureScenario,
  'base-popper': BasePopperScenario,
  'dropdown-menu': DropdownMenuScenario,
  'action-group': ActionGroupScenario,
  feedback: FeedbackScenario,
})
