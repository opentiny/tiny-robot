import { ChangeDetectionStrategy, ViewEncapsulation, Component } from '@angular/core'
import { TrThemeProviderComponent, useTheme } from '@opentiny/tiny-robot-angular'
import '@opentiny/tiny-robot-styles'

@Component({
  selector: 'demo-color-mode-controls',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p>颜色模式：{{ theme.currentColorMode() }}，实际配色：{{ theme.resolvedColorMode() }}</p>
    <div class="theme-provider-demo-controls">
      <button type="button" (click)="theme.toggleColorMode()">切换亮暗配色</button>
      <button type="button" (click)="theme.setColorMode('light')">亮色</button>
      <button type="button" (click)="theme.setColorMode('dark')">暗色</button>
      <button type="button" (click)="theme.setColorMode('auto')">跟随系统</button>
    </div>
  `,
})
class ColorModeControls {
  protected readonly theme = useTheme()!
}

@Component({
  selector: 'demo-color-mode',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  styles: `
    /* @example-styles */
  `,
  imports: [TrThemeProviderComponent, ColorModeControls],
  template: `
    <section id="theme-provider-color-mode" class="theme-provider-demo">
      <tr-theme-provider targetElement="#theme-provider-color-mode">
        <demo-color-mode-controls />
      </tr-theme-provider>
    </section>
  `,
})
export class Demo {}
