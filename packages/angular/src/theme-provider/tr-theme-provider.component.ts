import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  DOCUMENT,
  afterNextRender,
  afterRenderEffect,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core'
import {
  DEFAULT_THEME_STORAGE_KEY,
  DEFAULT_THEME_TARGET,
  oppositeColorMode,
  persistThemeChanges,
  readThemeData,
  resolveColorMode,
  type ColorMode,
  type ResolvedColorMode,
  type ThemeData,
  type ThemeStorage,
} from '@opentiny/tiny-robot-core/theme-provider'
import { applyThemeToTarget, subscribeToSystemColorMode } from '@opentiny/tiny-robot-core/dom'

@Component({
  selector: 'tr-theme-provider',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
  template: '<ng-content />',
})
export class TrThemeProviderComponent {
  readonly theme = input<string>()
  readonly colorMode = input<ColorMode>()
  readonly defaultTheme = input('')
  readonly defaultColorMode = input<ColorMode>('auto')
  readonly targetElement = input(DEFAULT_THEME_TARGET)
  readonly storage = input<ThemeStorage>()
  readonly storageKey = input(DEFAULT_THEME_STORAGE_KEY)
  readonly themeChange = output<string>()
  readonly colorModeChange = output<ColorMode>()

  private readonly local = signal<ThemeData | null>(null)
  private readonly systemMode = signal<ResolvedColorMode>('light')
  readonly currentTheme = computed(() => this.theme() ?? this.local()?.theme ?? this.defaultTheme())
  readonly currentColorMode = computed(() => this.colorMode() ?? this.local()?.colorMode ?? this.defaultColorMode())
  readonly systemColorMode = this.systemMode.asReadonly()
  readonly resolvedColorMode = computed(() => resolveColorMode(this.currentColorMode(), this.systemColorMode()))

  constructor() {
    const document = inject(DOCUMENT)
    const destroyRef = inject(DestroyRef)
    let previous: ThemeData | undefined

    afterNextRender(() => {
      const stored = readThemeData(this.storage(), this.storageKey())
      this.local.set({
        theme: stored.theme ?? this.defaultTheme(),
        colorMode: stored.colorMode ?? this.defaultColorMode(),
      })
      destroyRef.onDestroy(subscribeToSystemColorMode(document.defaultView, (mode) => this.systemMode.set(mode)))
    })

    afterRenderEffect({
      write: () => {
        if (!this.local()) return

        const current = { theme: this.currentTheme(), colorMode: this.currentColorMode() }
        applyThemeToTarget(document, this.targetElement(), current.theme, this.resolvedColorMode())
        persistThemeChanges(this.storage(), this.storageKey(), previous, current)
        previous = current
      },
    })
  }

  setTheme(value: string): void {
    if (value === this.currentTheme()) return
    if (this.theme() === undefined) {
      this.local.update((current) => ({ colorMode: this.currentColorMode(), ...current, theme: value }))
    }
    this.themeChange.emit(value)
  }

  setColorMode(value: ColorMode): void {
    if (value === this.currentColorMode()) return
    if (this.colorMode() === undefined) {
      this.local.update((current) => ({ theme: this.currentTheme(), ...current, colorMode: value }))
    }
    this.colorModeChange.emit(value)
  }

  toggleColorMode(): void {
    this.setColorMode(oppositeColorMode(this.resolvedColorMode()))
  }
}

export function useTheme(): TrThemeProviderComponent | null {
  return inject(TrThemeProviderComponent, { optional: true })
}
