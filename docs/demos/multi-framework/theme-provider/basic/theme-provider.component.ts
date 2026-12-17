import { ChangeDetectionStrategy, Component } from '@angular/core'
import { TrThemeProviderComponent, useTheme } from '@opentiny/tiny-robot-angular'
import '@opentiny/tiny-robot-styles/index.css'

@Component({
  selector: 'button[demoThemeControl]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    style: 'color: var(--tr-text-primary)',
    '(click)': 'theme.toggleColorMode()',
  },
  template: "{{ theme.resolvedColorMode() === 'light' ? '切换为暗色' : '切换为亮色' }}",
})
class ThemeControl {
  protected readonly theme = useTheme()!
}

@Component({
  selector: 'demo-theme-provider',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TrThemeProviderComponent, ThemeControl],
  template: `
    <section id="theme-example" style="background: var(--tr-dropdown-menu-bg-color); padding: 12px">
      <tr-theme-provider targetElement="#theme-example" defaultColorMode="light">
        <button demoThemeControl type="button"></button>
      </tr-theme-provider>
    </section>
  `,
})
export class ThemeProviderExample {}
