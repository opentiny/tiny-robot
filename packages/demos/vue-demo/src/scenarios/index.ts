import type { Component } from 'vue'
import InfrastructureScenario from './InfrastructureScenario.vue'
import ModelSelectorScenario from './ModelSelectorScenario.vue'

/**
 * Component harness scenario registry (`/?component=<name>`).
 * Uses a null-prototype object so inherited Object.prototype keys (e.g. `__proto__`) never resolve.
 * Register each migrated multi-framework component here so `App.vue` stays untouched.
 */
export const VUE_SCENARIOS: Record<string, Component> = Object.assign(Object.create(null), {
  infrastructure: InfrastructureScenario,
  'model-selector': ModelSelectorScenario,
})
