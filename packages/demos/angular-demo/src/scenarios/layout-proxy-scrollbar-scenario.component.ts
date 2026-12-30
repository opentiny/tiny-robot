import { ChangeDetectionStrategy, Component, signal } from '@angular/core'
import { TrLayoutProxyScrollbarComponent } from '@opentiny/tiny-robot-angular'
@Component({
  selector: 'demo-layout-proxy-scrollbar-scenario',
  imports: [TrLayoutProxyScrollbarComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<section aria-label="Proxy scrollbar contract">
    <button type="button" data-testid="scrollbar-switch" (click)="active.set('B')">Use scroll area B</button
    ><button type="button" data-testid="scrollbar-unmount" (click)="toggleMounted()">Toggle scrollbar mount</button
    ><output data-testid="scrollbar-active">{{ active() }}</output>
    <div style="display:flex;gap:24px">
      <div
        style="position:relative;width:240px;height:240px;--scrollbar-block-inset:0px;--scrollbar-inline-end:4px;--scrollbar-thumb-inset:0px;--tr-layout-main-scrollbar-width:8px;--tr-layout-main-scrollbar-thumb-bg:#888"
      >
        <div
          #areaA
          data-testid="scroll-area-a"
          tabindex="0"
          aria-label="Scroll area A"
          style="height:100%;overflow:auto"
        >
          @for (i of rowsA; track i) {
            <div style="height:32px">Area A row {{ i }}</div>
          }
        </div>
        @if (mounted()) {
          <tr-layout-proxy-scrollbar [scrollTarget]="active() === 'A' ? areaA : areaB" />
        }
      </div>
      <div
        #areaB
        data-testid="scroll-area-b"
        tabindex="0"
        aria-label="Scroll area B"
        style="width:240px;height:240px;overflow:auto"
      >
        @for (i of rowsB; track i) {
          <div style="height:32px">Area B row {{ i }}</div>
        }
      </div>
    </div>
    <p data-testid="scrollbar-selectable">Selectable content after scrollbar cleanup</p>
  </section>`,
})
export class LayoutProxyScrollbarScenarioComponent {
  readonly active = signal<'A' | 'B'>('A')
  readonly mounted = signal(true)
  readonly rowsA = Array.from({ length: 40 }, (_, i) => i + 1)
  readonly rowsB = Array.from({ length: 60 }, (_, i) => i + 1)
  toggleMounted() {
    this.mounted.update((value) => !value)
  }
}
