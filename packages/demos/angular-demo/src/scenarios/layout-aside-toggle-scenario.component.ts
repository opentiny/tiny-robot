import { ChangeDetectionStrategy, Component, signal } from '@angular/core'
import { TrLayoutAsideToggleComponent, TrLayoutComponent } from '@opentiny/tiny-robot-angular'

@Component({
  selector: 'demo-layout-aside-toggle-scenario',
  imports: [TrLayoutComponent, TrLayoutAsideToggleComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form aria-label="Aside toggle contract" style="height:360px" (submit)="submit($event)">
      <button type="button">Before toggles</button>
      <tr-layout
        mode="normal"
        [leftAside]="{ defaultOpen: false }"
        [rightAside]="{ defaultOpen: true }"
        (aside-open-change)="record($event)"
        (left-aside-open-change)="slotState($event)"
      >
        <div trLayoutHeader>
          <tr-layout-aside-toggle side="left" />
          <tr-layout-aside-toggle side="right" />
          <tr-layout-aside-toggle side="left" [disabled]="true">Disabled navigation toggle</tr-layout-aside-toggle>
          <button type="button">After toggles</button>
        </div>
        <div trLayoutLeftAside data-testid="toggle-left-content">Navigation content</div>
        <div trLayoutMain>
          <tr-layout-aside-toggle side="left"
            ><span data-testid="toggle-slot-state">{{ slot() }}</span></tr-layout-aside-toggle
          >
        </div>
        <div trLayoutRightAside data-testid="toggle-right-content">Side panel content</div>
      </tr-layout>
      <output data-testid="toggle-calls">{{ callsText() }}</output>
      <output data-testid="toggle-submit-count">{{ submitCount() }}</output>
    </form>
  `,
})
export class LayoutAsideToggleScenarioComponent {
  readonly calls = signal<unknown[]>([])
  readonly submitCount = signal(0)
  readonly slot = signal('closed')
  record(event: unknown) {
    this.calls.update((items) => [...items, event])
  }
  slotState(event: { open: boolean }) {
    this.slot.set(event.open ? 'open' : 'closed')
  }
  callsText() {
    return JSON.stringify(this.calls())
  }
  submit(event: Event) {
    event.preventDefault()
    this.submitCount.update((value) => value + 1)
  }
}
