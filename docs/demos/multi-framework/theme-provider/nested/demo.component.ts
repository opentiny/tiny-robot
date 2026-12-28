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
  selector: 'demo-nested-theme',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  styles: `
    /* @example-styles */
  `,
  imports: [TrThemeProviderComponent, ThemeControls],
  template: `
    <section id="theme-provider-nested-one" class="theme-provider-demo" aria-label="外层主题">
      <tr-theme-provider targetElement="#theme-provider-nested-one" defaultTheme="custom-theme">
        <demo-theme-controls />
        <section id="theme-provider-nested-two" class="theme-provider-demo" aria-label="内层主题">
          <tr-theme-provider targetElement="#theme-provider-nested-two">
            <demo-theme-controls />
          </tr-theme-provider>
        </section>
      </tr-theme-provider>
    </section>
  `,
})
export class Demo {}
