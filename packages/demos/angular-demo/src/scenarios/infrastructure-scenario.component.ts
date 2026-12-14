import { ChangeDetectionStrategy, Component } from '@angular/core'
import { TrSvgIconDirective } from '@opentiny/tiny-robot-angular'
import { IconDeepseek } from '@opentiny/tiny-robot-svgs/raw'

@Component({
  selector: 'app-infrastructure-scenario',
  imports: [TrSvgIconDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    style: 'display: contents',
  },
  template: `
    <section class="demo-card">
      <h2>Shared Styles &amp; Multi-Target SVG Icons</h2>
      <div class="demo-row">
        <svg class="demo-icon" data-testid="svg-icon" [trSvgIcon]="icon"></svg>
      </div>
    </section>
  `,
})
export class InfrastructureScenarioComponent {
  readonly icon = IconDeepseek
}
