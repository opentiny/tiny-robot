import { DOCUMENT, NgComponentOutlet } from '@angular/common'
import { Component, type Type, effect, inject, signal } from '@angular/core'
import { ANGULAR_SCENARIOS } from './scenarios'

@Component({
  selector: 'app-root',
  imports: [NgComponentOutlet],
  template: `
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
  `,
})
export class AppComponent {
  private readonly document = inject(DOCUMENT)
  readonly activeScenario: string
  readonly activeScenarioComponent: Type<unknown> | null
  readonly colorMode = signal<'light' | 'dark'>('light')

  constructor() {
    const params = new URLSearchParams(this.document.defaultView?.location.search ?? '')
    this.activeScenario = params.get('component')?.trim() || 'infrastructure'
    this.activeScenarioComponent = ANGULAR_SCENARIOS[this.activeScenario] ?? null
    this.colorMode.set(params.get('theme') === 'dark' ? 'dark' : 'light')

    effect(() => {
      this.document.documentElement.dataset.trColorMode = this.colorMode()
    })
  }

  toggleTheme() {
    this.colorMode.update((mode) => (mode === 'light' ? 'dark' : 'light'))
  }
}
