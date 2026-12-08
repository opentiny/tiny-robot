import type { Component } from 'vue'
import InfrastructureScenario from './InfrastructureScenario.vue'

/**
 * Component harness scenario registry (`/?component=<name>`).
 * Register each migrated multi-framework component here so `App.vue` stays untouched.
 */
export const VUE_SCENARIOS: Record<string, Component> = {
  infrastructure: InfrastructureScenario,
}
