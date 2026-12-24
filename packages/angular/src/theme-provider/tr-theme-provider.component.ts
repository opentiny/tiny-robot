import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  DOCUMENT,
  type OnInit,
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
import { applyThemeToTarget, readSystemColorMode, subscribeToSystemColorMode } from '@opentiny/tiny-robot-core/dom'

@Component({
  selector: 'tr-theme-provider',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
  template: '<ng-content />',
})
export class TrThemeProviderComponent implements OnInit {
  readonly theme = input<string>()
  readonly colorMode = input<ColorMode>()
  readonly defaultTheme = input('')
  readonly defaultColorMode = input<ColorMode>('auto')
  readonly targetElement = input(DEFAULT_THEME_TARGET)
  readonly storage = input<ThemeStorage>()
  readonly storageKey = input(DEFAULT_THEME_STORAGE_KEY)
  readonly themeChange = output<string>()
  readonly colorModeChange = output<ColorMode>()

  private readonly document = inject(DOCUMENT)
  private readonly stored = computed(() => readThemeData(this.storage(), this.storageKey()))
  private initialInputs: Partial<ThemeData> = {}
  private readonly initial = signal<ThemeData | null>(null)
  private readonly local = signal<Partial<ThemeData>>({})
  private readonly systemMode = signal<ResolvedColorMode>('light')
  readonly currentTheme = computed(
    () => this.theme() ?? this.local().theme ?? this.initial()?.theme ?? this.defaultTheme(),
  )
  readonly currentColorMode = computed(
    () => this.colorMode() ?? this.local().colorMode ?? this.initial()?.colorMode ?? this.defaultColorMode(),
  )
  readonly systemColorMode = this.systemMode.asReadonly()
  readonly resolvedColorMode = computed(() => resolveColorMode(this.currentColorMode(), this.systemColorMode()))

  constructor() {
    const destroyRef = inject(DestroyRef)
    let previous: ThemeData | undefined

    afterNextRender(() => {
      const stored = this.stored()
      const defaults = {
        theme: stored.theme ?? this.defaultTheme(),
        colorMode: stored.colorMode ?? this.defaultColorMode(),
      }
      previous = {
        theme: this.initialInputs.theme ?? defaults.theme,
        colorMode: this.initialInputs.colorMode ?? defaults.colorMode,
      }
      this.initial.set(defaults)
      destroyRef.onDestroy(subscribeToSystemColorMode(this.document.defaultView, (mode) => this.systemMode.set(mode)))
    })

    afterRenderEffect({
      write: () => {
        if (!this.initial()) return

        const current = { theme: this.currentTheme(), colorMode: this.currentColorMode() }
        applyThemeToTarget(this.document, this.targetElement(), current.theme, this.resolvedColorMode())
        persistThemeChanges(this.storage(), this.storageKey(), previous, current)
        previous = current
      },
    })
  }

  ngOnInit(): void {
    // Projected children may request a change before the first afterNextRender.
    this.initialInputs = { theme: this.theme(), colorMode: this.colorMode() }
  }

  setTheme(value: string): void {
    const current = this.currentTheme()
    if (this.theme() === undefined && value !== this.local().theme) {
      this.local.update((local) => ({ ...local, theme: value }))
    }
    if (value !== current) this.themeChange.emit(value)
  }

  setColorMode(value: ColorMode): void {
    const current = this.currentColorMode()
    if (this.colorMode() === undefined && value !== this.local().colorMode) {
      this.local.update((local) => ({ ...local, colorMode: value }))
    }
    if (value !== current) this.colorModeChange.emit(value)
  }

  toggleColorMode(): void {
    if (this.initial()) {
      this.setColorMode(oppositeColorMode(this.resolvedColorMode()))
      return
    }
    const mode = this.colorMode() ?? this.local().colorMode ?? this.stored().colorMode ?? this.defaultColorMode()
    this.setColorMode(oppositeColorMode(resolveColorMode(mode, readSystemColorMode(this.document.defaultView))))
  }
}

export function useTheme(): TrThemeProviderComponent | null {
  return inject(TrThemeProviderComponent, { optional: true })
}
