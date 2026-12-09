import { DOCUMENT, NgComponentOutlet } from '@angular/common'
import { Component, type Type, effect, inject, signal } from '@angular/core'
import { TrSvgIconDirective } from '@opentiny/tiny-robot-angular'
import { IconDeepseek } from '@opentiny/tiny-robot-svgs/raw'
import { ANGULAR_SCENARIOS } from './scenarios'

@Component({
  selector: 'app-root',
  imports: [NgComponentOutlet, TrSvgIconDirective],
  template: `
    @if (isVisualMode) {
      <div
        class="visual-stage visual-stage--compact"
        data-testid="visual-root"
        data-framework="angular"
        [attr.data-component]="activeScenario"
        [attr.data-scenario]="scenarioVariant"
        [attr.data-tr-color-mode]="colorMode()"
        data-visual-ready="true"
      >
        @if (activeScenario === 'infrastructure') {
          <section class="visual-stage-box">
            <h2 style="margin: 0 0 12px; font-size: 15px;">Shared Styles &amp; Multi-Target SVG Icons</h2>
            <div class="visual-stage-row">
              <svg class="demo-icon" data-testid="svg-icon" style="width: 24px; height: 24px;" [trSvgIcon]="icon"></svg>
              <span style="color: var(--tr-text-primary); font-size: 14px;">TinyRobot Primary Text</span>
              <span style="color: var(--tr-text-secondary); font-size: 14px;">Secondary Text</span>
            </div>
          </section>
        } @else {
          <section class="visual-stage-box" data-testid="unknown-visual-scenario">
            <p>No Angular visual fixture registered for "{{ activeScenario }}/{{ scenarioVariant }}".</p>
          </section>
        }
      </div>
    } @else {
      <main
        class="demo-page"
        data-framework="angular"
        [attr.data-scenario]="activeScenario"
        [attr.data-tr-color-mode]="colorMode()"
      >
        <header class="demo-header">
          <h1>
            TinyRobot Multi-Framework Demo
            <span class="demo-badge" data-testid="framework-badge">Angular 20</span>
          </h1>
          <div class="demo-row">
            <span class="demo-output" data-testid="theme-status">{{ colorMode() }}</span>
            <button type="button" data-testid="toggle-theme" (click)="toggleTheme()">Theme: {{ colorMode() }}</button>
          </div>
        </header>

        @if (activeScenarioComponent) {
          <ng-container *ngComponentOutlet="activeScenarioComponent" />
        } @else {
          <section class="demo-card" data-testid="unknown-scenario">
            <h2>Unknown Scenario</h2>
            <p>No Angular harness registered for component "{{ activeScenario }}".</p>
          </section>
        }
      </main>
    }
  `,
})
export class AppComponent {
  private readonly document = inject(DOCUMENT)
  readonly activeScenario: string
  readonly activeScenarioComponent: Type<unknown> | null
  readonly scenarioVariant: string
  readonly isVisualMode: boolean
  readonly colorMode = signal<'light' | 'dark'>('light')
  readonly icon = IconDeepseek

  constructor() {
    const params = new URLSearchParams(this.document.defaultView?.location.search ?? '')
    this.activeScenario = params.get('component')?.trim() || 'infrastructure'
    this.activeScenarioComponent = ANGULAR_SCENARIOS[this.activeScenario] ?? null
    this.scenarioVariant = params.get('scenario')?.trim() || 'default'
    this.isVisualMode = params.get('visual') === '1'
    this.colorMode.set(params.get('theme') === 'dark' ? 'dark' : 'light')

    effect(() => {
      this.document.documentElement.dataset.trColorMode = this.colorMode()
    })
  }

  toggleTheme() {
    this.colorMode.update((mode) => (mode === 'light' ? 'dark' : 'light'))
  }
}
