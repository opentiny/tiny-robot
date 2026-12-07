import { DOCUMENT } from '@angular/common'
import { Component, effect, inject, signal } from '@angular/core'
import { TrSvgIconDirective } from '@opentiny/tiny-robot-angular'
import { IconDeepseek } from '@opentiny/tiny-robot-svgs/raw'

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [TrSvgIconDirective],
  template: `
    <main class="demo-page" data-framework="angular" [attr.data-tr-color-mode]="colorMode()">
      <header class="demo-header">
        <h1>
          TinyRobot Multi-Framework Demo
          <span class="demo-badge" data-testid="framework-badge">Angular 19</span>
        </h1>
        <button type="button" data-testid="toggle-theme" (click)="toggleTheme()">Theme: {{ colorMode() }}</button>
      </header>

      <section class="demo-card">
        <h2>Shared Styles &amp; Multi-Target SVG Icons</h2>
        <div class="demo-row">
          <svg class="demo-icon" data-testid="svg-icon" [trSvgIcon]="icon"></svg>
          <span class="demo-output" data-testid="theme-status">{{ colorMode() }}</span>
        </div>
      </section>
    </main>
  `,
})
export class AppComponent {
  private readonly document = inject(DOCUMENT)
  readonly colorMode = signal<'light' | 'dark'>('light')
  readonly icon = IconDeepseek

  constructor() {
    effect(() => {
      this.document.documentElement.dataset.trColorMode = this.colorMode()
    })
  }

  toggleTheme() {
    this.colorMode.update((mode) => (mode === 'light' ? 'dark' : 'light'))
  }
}
