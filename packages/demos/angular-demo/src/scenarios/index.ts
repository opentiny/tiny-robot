import type { Type } from '@angular/core'
import { InfrastructureScenarioComponent } from './infrastructure-scenario.component'

/**
 * Component harness scenario registry (`/?component=<name>`).
 * Register each migrated multi-framework component here so `app.component.ts` stays untouched.
 */
export const ANGULAR_SCENARIOS: Record<string, Type<unknown>> = {
  infrastructure: InfrastructureScenarioComponent,
}
