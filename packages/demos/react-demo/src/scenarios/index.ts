import type { ComponentType } from 'react'
import { InfrastructureScenario } from './InfrastructureScenario'

/**
 * Component harness scenario registry (`/?component=<name>`).
 * Register each migrated multi-framework component here so `App.tsx` stays untouched.
 */
export const REACT_SCENARIOS: Record<string, ComponentType> = {
  infrastructure: InfrastructureScenario,
}
