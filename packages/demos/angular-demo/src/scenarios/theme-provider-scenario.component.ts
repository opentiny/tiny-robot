import { ChangeDetectionStrategy, Component, signal } from '@angular/core'
import { TrThemeProviderComponent, useTheme } from '@opentiny/tiny-robot-angular'
import { getThemeStorage } from '../../../theme-storage'

@Component({
  selector: 'button[appThemeModeButton]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'color: var(--tr-text-primary)', '(click)': 'theme.toggleColorMode()' },
  template: '<ng-content />',
})
class ThemeModeButton {
  protected readonly theme = useTheme()!
}

@Component({
  selector: 'app-theme-provider-scenario',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TrThemeProviderComponent, ThemeModeButton],
  template: `
    <section id="theme-provider-outer-target" class="demo-card" data-testid="theme-provider-outer-target">
      <h2>Nested themes</h2>
      <tr-theme-provider
        targetElement="#theme-provider-outer-target"
        defaultTheme="ocean"
        defaultColorMode="light"
        [storage]="storage"
        storageKey="theme-provider-outer"
      >
        <div class="demo-row">
          <button appThemeModeButton type="button">Toggle outer theme</button>
        </div>
        @if (showInner()) {
          <div
            id="theme-provider-inner-target"
            class="demo-row"
            data-testid="theme-provider-inner-target"
            style="position: relative"
          >
            <tr-theme-provider
              targetElement="#theme-provider-inner-target"
              defaultTheme="forest"
              defaultColorMode="dark"
              [storage]="storage"
              storageKey="theme-provider-inner"
            >
              <button appThemeModeButton type="button">Toggle inner theme</button>
            </tr-theme-provider>

            @if (showMenu()) {
              <div
                data-testid="theme-provider-menu-panel"
                style="position: absolute; inset-inline-start: 100%; padding: 4px; background-color: var(--tr-dropdown-menu-bg-color)"
              >
                <div role="menu" aria-label="Actions">
                  <button
                    type="button"
                    role="menuitem"
                    style="color: var(--tr-text-primary)"
                    (click)="showMenu.set(false)"
                  >
                    Rename
                  </button>
                </div>
              </div>
            }
          </div>
          <div class="demo-row">
            <button
              type="button"
              aria-haspopup="menu"
              [attr.aria-expanded]="showMenu()"
              (click)="showMenu.update(toggle)"
            >
              Open actions
            </button>
            <button type="button" data-testid="theme-provider-unmount-inner" (click)="showInner.set(false)">
              Unmount inner theme
            </button>
          </div>
        }
      </tr-theme-provider>
    </section>
  `,
})
export class ThemeProviderScenarioComponent {
  protected readonly storage = getThemeStorage()
  protected readonly showInner = signal(true)
  protected readonly showMenu = signal(false)
  protected readonly toggle = (open: boolean) => !open
}
