import { Component, signal } from '@angular/core'
import {
  TrModelSelectorComponent,
  TrModelSelectorEmptyDirective,
  TrModelSelectorFooterDirective,
  TrModelSelectorHeaderDirective,
  TrModelSelectorItemDirective,
  type AngularModelSelectorOption,
  type ModelSelectorSnapshot,
} from '@opentiny/tiny-robot-angular'
import { IconDeepseek } from '@opentiny/tiny-robot-svgs/raw'

const SVG_DATA_URL =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" fill="#1476ff"/></svg>',
  )

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    TrModelSelectorComponent,
    TrModelSelectorHeaderDirective,
    TrModelSelectorItemDirective,
    TrModelSelectorEmptyDirective,
    TrModelSelectorFooterDirective,
  ],
  template: `
    <main class="demo-page" data-framework="angular" [attr.data-tr-color-mode]="colorMode()">
      <header class="demo-header">
        <h1>
          TinyRobot ModelSelector
          <span class="demo-badge" data-testid="framework-badge">Angular 19</span>
        </h1>
        <button type="button" data-testid="toggle-theme" (click)="toggleTheme()">Theme: {{ colorMode() }}</button>
      </header>

      <section class="demo-card">
        <h2>1. Basic + Grouped + Search + Feature Fields</h2>
        <div class="demo-row">
          <tr-model-selector
            data-testid="basic-selector"
            [models]="models"
            defaultValue="alpha"
            [searchable]="true"
            placeholder="Choose model"
            searchPlaceholder="Search models"
            [closeOnSelect]="false"
            (selectionChange)="recordBasicChange($event)"
          />
          <output class="demo-output" data-testid="basic-events">{{ json(basicEvents()) }}</output>
        </div>
      </section>

      <section class="demo-card">
        <h2>2. Controlled Mode & Rejected Controlled Updates</h2>
        <div class="demo-row">
          <button type="button" data-testid="toggle-controlled-open" (click)="toggleControlledOpen()">
            Toggle controlled panel
          </button>
          <tr-model-selector
            data-testid="controlled-selector"
            [models]="models"
            [modelValue]="controlledValue()"
            [open]="controlledOpen()"
            placeholder="Choose model"
            (modelValueChange)="onControlledModelChange($event)"
            (openChange)="onControlledOpenChange($event)"
          />
          <output class="demo-output" data-testid="controlled-state">
            {{ controlledValue() }}:{{ controlledOpen() }}
          </output>
          <output class="demo-output" data-testid="controlled-events">{{ json(controlledEvents()) }}</output>
        </div>
        <div class="demo-row">
          <tr-model-selector
            data-testid="rejected-selector"
            [models]="models"
            modelValue="alpha"
            [open]="false"
            (openChange)="onRejectedOpenChange($event)"
          />
          <output class="demo-output" data-testid="rejected-events">{{ json(rejectedEvents()) }}</output>
        </div>
      </section>

      <section class="demo-card">
        <h2>3. Custom Dynamic Renderers (Typed TemplateRef Directives)</h2>
        <div class="demo-row">
          <tr-model-selector
            data-testid="slots-selector"
            [models]="models"
            [modelValue]="slotsSelected()"
            (modelValueChange)="slotsSelected.set($event)"
            [searchable]="true"
            placeholder="Choose model"
            searchPlaceholder="Search models"
            [closeOnSelect]="false"
            (selectionChange)="recordSlotsChange($event)"
          >
            <ng-template trModelSelectorHeader let-option="option" let-query="query">
              <div data-testid="custom-header">{{ option?.label }}:{{ query }}</div>
            </ng-template>
            <ng-template trModelSelectorItem let-option="option" let-selected="selected" let-highlighted="highlighted">
              <span>{{ option.label }} {{ selected ? 'selected' : '' }} {{ highlighted ? 'highlighted' : '' }}</span>
            </ng-template>
            <ng-template trModelSelectorEmpty let-query="query">
              <span data-testid="custom-empty">Nothing for {{ query }}</span>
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
                  data-testid="footer-toggle-search"
                  (click)="setFeatureValue('search', values['search'] !== true)"
                >
                  Footer Search: {{ values['search'] === true ? 'true' : 'false' }}
                </button>
                <button type="button" data-testid="footer-close" (click)="onFooterClose(close)">Done</button>
              </div>
            </ng-template>
          </tr-model-selector>
          <output class="demo-output" data-testid="slots-events">{{ json(slotsEvents()) }}</output>
        </div>
      </section>

      <section class="demo-card">
        <h2>4. Keyboard Navigation (Non-Searchable)</h2>
        <div class="demo-row">
          <tr-model-selector
            data-testid="keyboard-selector"
            [models]="models"
            [modelValue]="keyboardSelected()"
            (modelValueChange)="keyboardSelected.set($event)"
            [searchable]="false"
            placeholder="Choose model"
            [closeOnSelect]="false"
            (selectionChange)="recordKeyboardChange($event)"
          />
          <output class="demo-output" data-testid="keyboard-events">{{ json(keyboardEvents()) }}</output>
        </div>
      </section>

      <section class="demo-card">
        <h2>5. Multi-Instance Isolation, Outside Click & Disabled</h2>
        <div class="demo-row">
          <tr-model-selector data-testid="primary-selector" [models]="models" defaultValue="alpha" />
          <tr-model-selector data-testid="secondary-selector" [models]="models" defaultValue="beta" />
          <button type="button" data-testid="outside-action">Outside</button>
          <tr-model-selector data-testid="disabled-selector" [models]="models" defaultValue="alpha" [disabled]="true" />
        </div>
      </section>

      <section class="demo-card">
        <h2>6. Variants, Sizes, Custom Filter, Non-Shrinking Width & Overlay Host</h2>
        <div class="demo-row">
          <tr-model-selector data-testid="size-small" [models]="shortModels" size="small" variant="outline" />
          <tr-model-selector data-testid="size-normal" [models]="shortModels" size="normal" variant="muted" />
          <tr-model-selector data-testid="size-large" [models]="shortModels" size="large" variant="ghost" />
          <tr-model-selector
            data-testid="custom-panel-selector"
            [models]="models"
            defaultValue="alpha"
            panelClass="demo-custom-panel"
          />
          <tr-model-selector
            data-testid="custom-filter-selector"
            [models]="models"
            defaultValue="alpha"
            [searchable]="true"
            searchPlaceholder="Filter by id"
            [filterMethod]="customFilter"
          />
          <tr-model-selector
            data-testid="dynamic-width-selector"
            [models]="dynamicModels()"
            defaultValue="short-a"
            [searchable]="true"
            searchPlaceholder="Filter width"
          >
            <ng-template trModelSelectorHeader>
              <button type="button" data-testid="load-wide-models" (click)="loadWideModels()">Load wide models</button>
            </ng-template>
          </tr-model-selector>
        </div>
        <div class="demo-floating-surface" data-tr-layout-mode="floating">
          <tr-model-selector
            data-testid="floating-host-selector"
            [models]="models"
            [modelValue]="floatingValue()"
            (modelValueChange)="floatingValue.set($event)"
          />
          <div data-tr-floating-overlay-host></div>
        </div>
      </section>
    </main>
  `,
})
export class AppComponent {
  readonly colorMode = signal<'light' | 'dark'>('light')

  readonly models: readonly AngularModelSelectorOption[] = [
    {
      id: 'alpha',
      label: 'Alpha model',
      description: 'Fast multimodal model',
      group: 'Team Alpha',
      icon: IconDeepseek,
      features: [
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
        { key: 'search', label: '搜索', type: 'switch' },
      ],
    },
    { id: 'locked', label: 'Locked model', description: 'Unavailable model', group: 'Team Alpha', disabled: true },
    {
      id: 'beta',
      label: 'Beta model',
      description: 'Only custom filter finds this',
      group: 'Team Beta',
      icon: SVG_DATA_URL,
    },
  ]

  readonly shortModels: readonly AngularModelSelectorOption[] = [
    { id: 'short-a', label: 'A' },
    { id: 'short-b', label: 'B' },
  ]

  readonly wideModels: readonly AngularModelSelectorOption[] = [
    { id: 'wide-a', label: 'A model name intentionally wider than the initial panel' },
    { id: 'wide-b', label: 'Another wide model name' },
  ]

  readonly basicEvents = signal<string[]>([])
  readonly controlledValue = signal<string | null>('alpha')
  readonly controlledOpen = signal(false)
  readonly controlledEvents = signal<string[]>([])
  readonly rejectedEvents = signal<string[]>([])
  readonly slotsSelected = signal<string | null>('alpha')
  readonly slotsEvents = signal<string[]>([])
  readonly keyboardSelected = signal<string | null>('alpha')
  readonly keyboardEvents = signal<string[]>([])
  readonly dynamicModels = signal<readonly AngularModelSelectorOption[]>(this.shortModels)
  readonly floatingValue = signal<string | null>('alpha')

  readonly customFilter = (query: string, option: AngularModelSelectorOption) =>
    option.id.includes(query.trim().toLowerCase())

  json(value: unknown): string {
    return JSON.stringify(value)
  }

  toggleTheme(): void {
    const next = this.colorMode() === 'light' ? 'dark' : 'light'
    this.colorMode.set(next)
    document.documentElement.setAttribute('data-tr-color-mode', next)
  }

  private pushChange(
    target: ReturnType<typeof signal<string[]>>,
    payload: { current: ModelSelectorSnapshot; previous: ModelSelectorSnapshot },
  ): void {
    const { current, previous } = payload
    if (current.modelId !== previous.modelId) {
      target.update((list) => [...list, `model:${current.modelId}`])
      return
    }
    for (const [key, value] of Object.entries(current.featureValues)) {
      if (value !== previous.featureValues[key]) {
        target.update((list) => [...list, `field:${key}=${String(value)}`])
      }
    }
  }

  recordBasicChange(payload: { current: ModelSelectorSnapshot; previous: ModelSelectorSnapshot }): void {
    this.pushChange(this.basicEvents, payload)
  }

  recordSlotsChange(payload: { current: ModelSelectorSnapshot; previous: ModelSelectorSnapshot }): void {
    this.pushChange(this.slotsEvents, payload)
  }

  recordKeyboardChange(payload: { current: ModelSelectorSnapshot; previous: ModelSelectorSnapshot }): void {
    this.pushChange(this.keyboardEvents, payload)
  }

  toggleControlledOpen(): void {
    this.controlledOpen.update((v) => !v)
  }

  onControlledModelChange(val: string | null): void {
    this.controlledEvents.update((list) => [...list, `model:${val}`])
    this.controlledValue.set(val)
  }

  onControlledOpenChange(val: boolean): void {
    this.controlledEvents.update((list) => [...list, `open:${val}`])
    this.controlledOpen.set(val)
  }

  onRejectedOpenChange(val: boolean): void {
    this.rejectedEvents.update((list) => [...list, `open:${val}`])
  }

  onFooterClose(close: () => void): void {
    this.slotsEvents.update((list) => [...list, 'footer-close'])
    close()
  }

  loadWideModels(): void {
    this.dynamicModels.set(this.wideModels)
  }
}
