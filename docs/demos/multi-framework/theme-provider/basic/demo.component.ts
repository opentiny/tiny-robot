import { ChangeDetectionStrategy, ViewEncapsulation, Component } from '@angular/core'
import { TrThemeProviderComponent, useTheme } from '@opentiny/tiny-robot-angular'
import '@opentiny/tiny-robot-styles'

@Component({
  selector: 'demo-theme-controls',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p>当前主题：{{ theme.currentTheme() || '默认' }}</p>
    <div class="theme-provider-demo-controls">
      <button type="button" (click)="theme.setTheme('')">使用默认主题</button>
      <button type="button" (click)="theme.setTheme('custom-theme')">使用自定义主题</button>
    </div>
  `,
})
class ThemeControls {
  protected readonly theme = useTheme()!
}

@Component({
  selector: 'demo-theme',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  styles: `
    /* @example-styles */
  `,
  imports: [TrThemeProviderComponent, ThemeControls],
  template: `
    <section id="theme-provider-theme" class="theme-provider-demo">
      <tr-theme-provider targetElement="#theme-provider-theme" defaultTheme="custom-theme">
        <demo-theme-controls />
      </tr-theme-provider>
    </section>
  `,
})
export class Demo {}
