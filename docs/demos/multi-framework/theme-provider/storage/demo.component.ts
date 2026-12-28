import { ChangeDetectionStrategy, ViewEncapsulation, Component, signal } from '@angular/core'
import { TrThemeProviderComponent, useTheme } from '@opentiny/tiny-robot-angular'
import '@opentiny/tiny-robot-styles'
import { storage, temporary } from './storage'

@Component({
  selector: 'demo-storage-controls',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p>当前主题：{{ theme.currentTheme() || '默认' }}，颜色模式：{{ theme.currentColorMode() }}</p>
    <div class="theme-provider-demo-controls">
      <button type="button" (click)="theme.setTheme('')">使用默认主题</button>
      <button type="button" (click)="theme.setTheme('custom-theme')">使用自定义主题</button>
      <button type="button" (click)="theme.toggleColorMode()">切换亮暗配色</button>
      <button type="button" (click)="theme.setColorMode('auto')">跟随系统</button>
    </div>
  `,
})
class StorageControls {
  protected readonly theme = useTheme()!
}

@Component({
  selector: 'demo-theme-storage',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  styles: `
    /* @example-styles */
  `,
  imports: [TrThemeProviderComponent, StorageControls],
  template: `
    @if (temporary) {
      <label><input type="checkbox" [checked]="visible()" (change)="visible.set(!visible())" />显示主题卡片</label>
    }
    @if (visible()) {
      <section id="theme-provider-storage" class="theme-provider-demo">
        <tr-theme-provider
          targetElement="#theme-provider-storage"
          [storage]="storage"
          storageKey="custom-theme-data-storage"
        >
          <demo-storage-controls />
        </tr-theme-provider>
      </section>
    }
  `,
})
export class Demo {
  protected readonly storage = storage
  protected readonly temporary = temporary
  protected readonly visible = signal(true)
}
