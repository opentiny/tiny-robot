import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core'
import {
  TrConfigDirective,
  TrModelSelectorComponent,
  TrModelSelectorEmptyDirective,
  TrModelSelectorFooterDirective,
  TrModelSelectorHeaderDirective,
  TrModelSelectorItemDirective,
  type AngularModelSelectorOption,
  type AngularModelSelectorSelectionChangeEvent,
  type Direction,
} from '@opentiny/tiny-robot-angular'
import enUS from '@opentiny/tiny-robot-core/locales/en-US'
import zhCN from '@opentiny/tiny-robot-core/locales/zh-CN'
import { IconDeepseek } from '@opentiny/tiny-robot-svgs/raw'

const I18N_LOCALES = [zhCN, enUS] as const

const BETA_ICON_URL =
  'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" fill="%231476ff"/></svg>'

const BASE_MODELS: readonly AngularModelSelectorOption[] = [
  {
    id: 'alpha',
    label: 'Alpha model',
    description: 'Fast multimodal model',
    group: 'Team Alpha',
    icon: IconDeepseek,
    features: [
      { key: 'search', label: '搜索', type: 'switch', defaultValue: false },
      {
        key: 'mode',
        label: '模式',
        type: 'select',
        defaultValue: 'off',
        options: [
          { value: 'off', label: '关闭' },
          { value: 'high', label: '高' },
        ],
      },
    ],
  },
  {
    id: 'locked',
    label: 'Locked model',
    description: 'Unavailable model',
    group: 'Team Alpha',
    disabled: true,
  },
  {
    id: 'beta',
    label: 'Beta model',
    description: 'Only custom filter finds this',
    group: 'Team Beta',
    icon: BETA_ICON_URL,
  },
]

const SHORT_MODELS: readonly AngularModelSelectorOption[] = [
  { id: 'short-a', label: 'A' },
  { id: 'short-b', label: 'B' },
]

const WIDE_MODELS: readonly AngularModelSelectorOption[] = [
  { id: 'wide-a', label: 'A model name intentionally wider than the initial panel' },
  { id: 'wide-b', label: 'Another wide model name' },
]

@Component({
  selector: 'app-model-selector-scenario',
  imports: [
    TrConfigDirective,
    TrModelSelectorComponent,
    TrModelSelectorHeaderDirective,
    TrModelSelectorItemDirective,
    TrModelSelectorEmptyDirective,
    TrModelSelectorFooterDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    style: 'display: contents',
  },
  template: `
    <section class="demo-card">
      <h2>1. Basic Grouped Selection, Icons, Search &amp; Feature Fields</h2>
      <div class="demo-row">
        <div data-testid="model-selector-basic">
          <tr-model-selector
            [models]="baseModels"
            defaultValue="alpha"
            [searchable]="true"
            placeholder="Choose model"
            searchPlaceholder="Search models"
            (selectionChange)="onBasicChange($event)"
          />
        </div>
        <output class="demo-output" data-testid="model-selector-basic-events">{{ basicEventsJson() }}</output>
      </div>
    </section>

    <section class="demo-card">
      <h2>2. Controlled Value/Open &amp; Rejected Updates</h2>
      <div class="demo-row">
        <button type="button" data-testid="model-selector-controlled-open-btn" (click)="toggleControlledOpen()">
          Toggle Controlled Open
        </button>
        <button type="button" data-testid="model-selector-controlled-reject-toggle" (click)="toggleRejectUpdates()">
          Reject Updates: {{ rejectUpdates() }}
        </button>
        <div data-testid="model-selector-controlled">
          <tr-model-selector
            [models]="baseModels"
            [modelValue]="controlledValue()"
            [open]="controlledOpen()"
            placeholder="Controlled model"
            (modelValueChange)="onControlledValueChange($event)"
            (openChange)="onControlledOpenChange($event)"
          />
        </div>
        <output class="demo-output" data-testid="model-selector-controlled-state">
          {{ controlledValue() }}:{{ controlledOpen() }}:{{ rejectUpdates() }}
        </output>
        <output class="demo-output" data-testid="model-selector-controlled-events">
          {{ controlledEventsJson() }}
        </output>
      </div>
    </section>

    <section class="demo-card">
      <h2>3. Contextual Dynamic Renderers (Header, Item, Empty, Footer)</h2>
      <div class="demo-row">
        <div data-testid="model-selector-slots">
          <tr-model-selector
            [models]="baseModels"
            defaultValue="alpha"
            [searchable]="true"
            [closeOnSelect]="false"
            placeholder="Choose model"
            searchPlaceholder="Search models"
          >
            <ng-template trModelSelectorHeader let-option="option" let-query="query">
              <div data-testid="model-selector-slots-header">{{ option?.label }}:{{ query }}</div>
            </ng-template>
            <ng-template trModelSelectorItem let-option="option" let-selected="selected" let-highlighted="highlighted">
              <span>{{ option.label }} {{ selected ? 'selected' : '' }} {{ highlighted ? 'highlighted' : '' }}</span>
            </ng-template>
            <ng-template trModelSelectorEmpty let-query="query">
              <span data-testid="model-selector-slots-empty">Nothing for {{ query }}</span>
            </ng-template>
            <ng-template
              trModelSelectorFooter
              let-values="values"
              let-setFeatureValue="setFeatureValue"
              let-close="close"
            >
              <div class="demo-row">
                <button
                  type="button"
                  data-testid="model-selector-slots-footer-toggle"
                  (click)="setFeatureValue('search', values['search'] !== true)"
                >
                  Footer Search: {{ values['search'] }}
                </button>
                <button type="button" data-testid="model-selector-slots-footer-close" (click)="close()">
                  Close Panel
                </button>
              </div>
            </ng-template>
          </tr-model-selector>
        </div>
      </div>
    </section>

    <section class="demo-card">
      <h2>4. Keyboard Navigation &amp; Disabled Skipping</h2>
      <div class="demo-row">
        <div data-testid="model-selector-keyboard">
          <tr-model-selector
            [models]="baseModels"
            defaultValue="alpha"
            [searchable]="false"
            [closeOnSelect]="false"
            placeholder="Keyboard model"
            (selectionChange)="onKeyboardChange($event)"
          />
        </div>
        <output class="demo-output" data-testid="model-selector-keyboard-events">{{ keyboardEventsJson() }}</output>
      </div>
    </section>

    <section class="demo-card">
      <h2>5. Multi-Instance Isolation, Outside Click, Disabled &amp; Unmount Cleanup</h2>
      <div class="demo-row">
        <button type="button" data-testid="model-selector-outside-action">Outside</button>
        <div data-testid="model-selector-primary">
          <tr-model-selector [models]="baseModels" defaultValue="alpha" placeholder="Primary model" />
        </div>
        <div data-testid="model-selector-secondary">
          <tr-model-selector [models]="baseModels" defaultValue="beta" placeholder="Secondary model" />
        </div>
        <div data-testid="model-selector-disabled">
          <tr-model-selector [models]="baseModels" [disabled]="true" placeholder="Disabled model" />
        </div>
        <button type="button" data-testid="model-selector-unmount-btn" (click)="toggleMountable()">Toggle Mount</button>
        @if (showMountable()) {
          <div data-testid="model-selector-mountable">
            <tr-model-selector
              [models]="baseModels"
              defaultValue="alpha"
              [searchable]="true"
              placeholder="Mountable model"
              searchPlaceholder="Search mountable"
            />
          </div>
        }
      </div>
    </section>

    <section class="demo-card">
      <h2>6. Sizes, Custom Panel Class, Custom Filter, Non-Shrinking Width &amp; Floating Host</h2>
      <div class="demo-row">
        <div data-testid="model-selector-size-small">
          <tr-model-selector [models]="shortModels" size="small" placeholder="Small" />
        </div>
        <div data-testid="model-selector-size-normal">
          <tr-model-selector [models]="shortModels" size="normal" placeholder="Normal" />
        </div>
        <div data-testid="model-selector-size-large">
          <tr-model-selector [models]="shortModels" size="large" placeholder="Large" />
        </div>
        <div data-testid="model-selector-custom-panel">
          <tr-model-selector [models]="baseModels" panelClass="demo-custom-panel" placeholder="Custom panel" />
        </div>
        <div data-testid="model-selector-custom-filter">
          <tr-model-selector
            [models]="baseModels"
            defaultValue="alpha"
            [searchable]="true"
            searchPlaceholder="Filter by id"
            [filterMethod]="customFilterById"
          />
        </div>
        <div data-testid="model-selector-dynamic-width">
          <tr-model-selector
            [models]="dynamicModels()"
            defaultValue="short-a"
            [searchable]="true"
            searchPlaceholder="Filter width"
          >
            <ng-template trModelSelectorHeader>
              <button type="button" data-testid="model-selector-load-wide" (click)="loadWideModels()">
                Load wide models
              </button>
            </ng-template>
          </tr-model-selector>
        </div>
      </div>

      <div class="demo-floating-surface" data-tr-layout-mode="floating">
        <div data-tr-floating-overlay-host data-testid="model-selector-floating-overlay-host"></div>
        <div data-testid="model-selector-floating-host">
          <tr-model-selector [models]="baseModels" defaultValue="alpha" placeholder="Floating host model" />
        </div>
      </div>
    </section>

    <section class="demo-card">
      <h2>7. Internationalization (i18n) &amp; Direction (lang / dir)</h2>
      <div class="demo-row">
        <div data-testid="model-selector-i18n-unconfigured">
          <tr-model-selector [models]="baseModels" [searchable]="true" />
        </div>
        <button type="button" data-testid="model-selector-i18n-toggle-locale" (click)="toggleI18nLocale()">
          Locale: {{ i18nLocale() }}
        </button>
        <button type="button" data-testid="model-selector-i18n-toggle-dir" (click)="toggleI18nDir()">
          Dir: {{ i18nDir() }}
        </button>
        <div [trConfig]="i18nConfig()" data-testid="model-selector-i18n-dynamic">
          <tr-model-selector [models]="baseModels" [searchable]="true" />
        </div>
        <div [trConfig]="i18nConfig()" data-testid="model-selector-i18n-explicit">
          <tr-model-selector [models]="baseModels" [searchable]="true" lang="zh-Hans" dir="ltr" />
        </div>
        <div [trConfig]="i18nConfig()" data-testid="model-selector-i18n-explicit-inherit">
          <tr-model-selector [models]="baseModels" [searchable]="true" lang="" dir="inherit" />
        </div>
        <div [trConfig]="i18nConfig()" data-testid="model-selector-i18n-explicit-auto">
          <tr-model-selector [models]="baseModels" [searchable]="true" dir="auto" />
        </div>
        <div [trConfig]="i18nConfig()" data-testid="model-selector-i18n-empty">
          <tr-model-selector [models]="[]" placeholder="" searchPlaceholder="" emptyText="" [searchable]="true" />
        </div>
      </div>
    </section>
  `,
})
export class ModelSelectorScenarioComponent {
  readonly baseModels = BASE_MODELS
  readonly shortModels = SHORT_MODELS

  readonly basicEvents = signal<string[]>([])
  readonly keyboardEvents = signal<string[]>([])

  readonly controlledValue = signal<string | null>('alpha')
  readonly controlledOpen = signal(false)
  readonly rejectUpdates = signal(false)
  readonly controlledEvents = signal<string[]>([])

  readonly showMountable = signal(true)
  readonly dynamicModels = signal<readonly AngularModelSelectorOption[]>(SHORT_MODELS)
  readonly i18nLocale = signal<'zh-CN' | 'en-US'>('zh-CN')
  readonly i18nDir = signal<Direction>('inherit')
  readonly i18nConfig = computed(() => ({
    locale: this.i18nLocale(),
    locales: I18N_LOCALES,
    dir: this.i18nDir(),
  }))

  readonly basicEventsJson = computed(() => JSON.stringify(this.basicEvents()))
  readonly keyboardEventsJson = computed(() => JSON.stringify(this.keyboardEvents()))
  readonly controlledEventsJson = computed(() => JSON.stringify(this.controlledEvents()))

  readonly customFilterById = (query: string, option: AngularModelSelectorOption) => {
    return option.id.includes(query.trim().toLowerCase())
  }

  onBasicChange(event: AngularModelSelectorSelectionChangeEvent): void {
    const { current, previous } = event
    if (current.modelId !== previous.modelId) {
      this.basicEvents.update((prev) => [...prev, `model:${current.modelId}`])
      return
    }
    for (const [key, value] of Object.entries(current.featureValues)) {
      if (value !== previous.featureValues[key]) {
        this.basicEvents.update((prev) => [...prev, `field:${key}=${String(value)}`])
      }
    }
  }

  onKeyboardChange(event: AngularModelSelectorSelectionChangeEvent): void {
    if (event.current.modelId !== event.previous.modelId) {
      this.keyboardEvents.update((prev) => [...prev, `model:${event.current.modelId}`])
    }
  }

  toggleControlledOpen(): void {
    this.controlledOpen.update((prev) => !prev)
  }

  toggleRejectUpdates(): void {
    this.rejectUpdates.update((prev) => !prev)
  }

  onControlledValueChange(value: string | null): void {
    this.controlledEvents.update((prev) => [...prev, `model:${value}`])
    if (!this.rejectUpdates()) {
      this.controlledValue.set(value)
    }
  }

  onControlledOpenChange(open: boolean): void {
    this.controlledEvents.update((prev) => [...prev, `open:${open}`])
    if (!this.rejectUpdates()) {
      this.controlledOpen.set(open)
    }
  }

  toggleMountable(): void {
    this.showMountable.update((prev) => !prev)
  }

  loadWideModels(): void {
    this.dynamicModels.set(WIDE_MODELS)
  }

  toggleI18nLocale(): void {
    this.i18nLocale.update((prev) => (prev === 'zh-CN' ? 'en-US' : 'zh-CN'))
  }

  toggleI18nDir(): void {
    this.i18nDir.update((prev) => (prev === 'inherit' ? 'rtl' : 'inherit'))
  }
}
