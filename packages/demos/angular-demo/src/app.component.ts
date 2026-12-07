import { DOCUMENT } from '@angular/common'
import { Component, effect, inject, signal } from '@angular/core'
import { TrSvgIconDirective } from '@opentiny/tiny-robot-angular'
import { IconDeepseek } from '@opentiny/tiny-robot-svgs/raw'

@Component({
  selector: 'app-root',
  imports: [TrSvgIconDirective],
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

      @if (activeScenario === 'infrastructure') {
        <section class="demo-card">
          <h2>Shared Styles &amp; Multi-Target SVG Icons</h2>
          <div class="demo-row">
            <svg class="demo-icon" data-testid="svg-icon" [trSvgIcon]="icon"></svg>
          </div>
        </section>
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
  readonly colorMode = signal<'light' | 'dark'>('light')
  readonly icon = IconDeepseek

  constructor() {
    const params = new URLSearchParams(this.document.defaultView?.location.search ?? '')
    this.activeScenario = params.get('component')?.trim() || 'infrastructure'
    this.colorMode.set(params.get('theme') === 'dark' ? 'dark' : 'light')

    effect(() => {
      this.document.documentElement.dataset.trColorMode = this.colorMode()
    })
  }

  toggleTheme() {
    this.colorMode.update((mode) => (mode === 'light' ? 'dark' : 'light'))
  }
}
