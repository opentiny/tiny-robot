import { ChangeDetectionStrategy, Component, signal } from '@angular/core'
import { TrLayoutAsideToggleComponent, TrLayoutComponent, TrModelSelectorComponent } from '@opentiny/tiny-robot-angular'

@Component({
  selector: 'demo-layout-scenario',
  imports: [TrLayoutComponent, TrLayoutAsideToggleComponent, TrModelSelectorComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section aria-label="Layout contract" style="min-height:1200px">
      <button type="button" (click)="accept.set(true)">Accept sidebar requests</button>
      <button type="button" (click)="toggleLeft()">Toggle left sidebar from host</button>
      <button type="button" (click)="toggleMode()">Toggle Layout mode</button>
      <button type="button" data-testid="layout-unmount" (click)="toggleMounted()">Toggle Layout mount</button>
      <div
        id="layout-explicit-overlay"
        data-testid="layout-explicit-overlay"
        style="position:relative;z-index:10000"
      ></div>
      <div style="height:360px;width:100%">
        @if (mounted()) {
          <tr-layout
            [mode]="mode()"
            [leftAside]="
              mode() === 'normal' ? { open: leftOpen(), expandedWidth: 180, minExpandedWidth: 140 } : undefined
            "
            [rightAside]="
              mode() === 'normal' ? { defaultOpen: true, expandedWidth: 180, minExpandedWidth: 140 } : undefined
            "
            [defaultFloatingState]="{ placement: 'top-left', offsetX: 80, offsetY: 120, width: 420, height: 340 }"
            [floatingOptions]="{ resizable: true, minWidth: 320, minHeight: 240 }"
            testId="layout-surface"
            (aside-open-change)="record('aside-open-change', $event)"
            (left-aside-open-change)="leftRequest($event)"
            (right-aside-open-change)="rightRequest($event)"
            (floating-drag-start)="record('drag-start', $event)"
            (floating-drag)="record('drag', $event)"
            (floating-drag-end)="record('drag-end', $event)"
            (floating-resize-start)="record('resize-start', $event)"
            (floating-resize)="record('resize', $event)"
            (floating-resize-end)="record('resize-end', $event)"
          >
            <div trLayoutLeftAside data-testid="layout-left-content">Left navigation</div>
            <div trLayoutHeader style="height:52px;display:flex;gap:16px;align-items:center;padding:0 20px">
              @if (mode() === 'normal') {
                <tr-layout-aside-toggle side="left"
                  ><span data-testid="layout-left-state">{{
                    leftOpen() ? 'Left open' : 'Left closed'
                  }}</span></tr-layout-aside-toggle
                ><tr-layout-aside-toggle side="right"
                  ><span data-testid="layout-right-state">{{
                    rightOpen() ? 'Right open' : 'Right closed'
                  }}</span></tr-layout-aside-toggle
                >
              }
              <tr-model-selector
                [modelValue]="selected()"
                [models]="models"
                (modelValueChange)="selected.set($event || '')"
                [appendTo]="appendTo"
                data-testid="layout-model-selector"
              />
            </div>
            <div
              trLayoutMain
              data-testid="layout-inner-scroll"
              tabindex="0"
              aria-label="Layout messages"
              style="height:100%;overflow:auto;overscroll-behavior:contain"
            >
              @for (i of rows; track i) {
                <div style="height:32px;padding-inline:20px;box-sizing:border-box">Message {{ i }}</div>
              }
            </div>
            <div trLayoutRightAside data-testid="layout-right-content">Right panel</div>
            <div trLayoutFooter style="height:24px">Layout footer</div>
          </tr-layout>
        }
      </div>
      <output data-testid="layout-calls">{{ callsText() }}</output
      ><output data-testid="layout-selected">{{ selected() }}</output>
    </section>
  `,
})
export class LayoutScenarioComponent {
  readonly mode = signal<'normal' | 'floating'>(
    new URLSearchParams(window.location.search).get('variant') === 'floating' ? 'floating' : 'normal',
  )
  readonly mounted = signal(true)
  readonly accept = signal(false)
  readonly leftOpen = signal(false)
  readonly rightOpen = signal(true)
  readonly selected = signal('first')
  readonly calls = signal<unknown[]>([])
  readonly rows = Array.from({ length: 50 }, (_, i) => i + 1)
  readonly models = [
    { id: 'first', label: 'First model' },
    { id: 'second', label: 'Second model' },
  ]
  readonly appendTo = new URLSearchParams(window.location.search).get('appendTo') || undefined
  record(phase: string, detail: unknown) {
    this.calls.update((items) => [...items, [phase, detail]])
  }
  leftRequest(detail: { open: boolean }) {
    this.record('left-aside-open-change', detail)
    if (this.accept()) this.leftOpen.set(detail.open)
  }
  rightRequest(detail: { open: boolean }) {
    this.rightOpen.set(detail.open)
    this.record('right-aside-open-change', detail)
  }
  toggleLeft() {
    this.leftOpen.update((value) => !value)
  }
  toggleMode() {
    this.mode.update((value) => (value === 'normal' ? 'floating' : 'normal'))
  }
  toggleMounted() {
    const next = !this.mounted()
    this.mounted.set(next)
    if (next) this.rightOpen.set(true)
  }
  callsText() {
    return JSON.stringify(this.calls())
  }
}
