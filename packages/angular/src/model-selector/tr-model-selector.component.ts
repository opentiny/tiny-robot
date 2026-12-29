import { NgTemplateOutlet } from '@angular/common'
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  EmbeddedViewRef,
  OnInit,
  TemplateRef,
  ViewContainerRef,
  computed,
  contentChild,
  effect,
  inject,
  input,
  isDevMode,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core'
import {
  createFloatingController,
  isFocusInsideElement,
  observeLayoutMode,
  resolveOverlayTarget,
  type Placement,
} from '@opentiny/tiny-robot-core/dom'
import {
  MODEL_SELECTOR_DEFAULTS,
  createModelSelectorStore,
  focusTriggerInRoot,
  handleListboxKeydown,
  handlePanelKeydown,
  handleSearchKeydown,
  handleTriggerKeydown,
  normalizePanelClass,
  observePanelMinWidth,
  scrollOptionIntoView,
  type ModelSelectorCoreConfig,
  type ModelSelectorDerivedState,
  type ModelSelectorFeatureValue,
  type ModelSelectorFeatureValues,
  type ModelSelectorPanelClass,
  type ModelSelectorSize,
  type ModelSelectorStore,
  type ModelSelectorVariant,
} from '@opentiny/tiny-robot-core/model-selector'
import {
  IconArrowDown,
  IconCheck,
  IconNoData,
  IconSearch,
  type RawSvgIconDescriptor,
} from '@opentiny/tiny-robot-svgs/raw'
import { TrSvgIconDirective, isRawSvgIconDescriptor } from '../svg-icon/tr-svg-icon.directive'
import {
  TrModelSelectorEmptyDirective,
  TrModelSelectorFooterDirective,
  TrModelSelectorHeaderDirective,
  TrModelSelectorItemDirective,
  TrModelSelectorTriggerDirective,
} from './directives'
import type {
  AngularModelSelectorEmptyTemplateContext,
  AngularModelSelectorFilterMethod,
  AngularModelSelectorFooterTemplateContext,
  AngularModelSelectorHeaderTemplateContext,
  AngularModelSelectorIcon,
  AngularModelSelectorItemTemplateContext,
  AngularModelSelectorOption,
  AngularModelSelectorSelectionChangeEvent,
  AngularModelSelectorTriggerTemplateContext,
  AngularModelSelectorTriggerTextContext,
} from './types'

let nextAngularInstanceId = 0

@Component({
  selector: 'tr-model-selector',
  imports: [NgTemplateOutlet, TrSvgIconDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    style: 'display: contents',
  },
  template: `
    <div [class]="rootClassName()">
      <span #referenceEl class="tr-model-selector__anchor">
        <button
          type="button"
          [class]="triggerClassName()"
          [title]="snapshot().triggerText"
          [disabled]="disabled()"
          [attr.aria-label]="snapshot().triggerText"
          [attr.aria-expanded]="snapshot().isOpen"
          [attr.aria-controls]="listboxId"
          aria-haspopup="listbox"
          (click)="onTriggerClick()"
          (keydown)="onTriggerKeydown($event)"
        >
          @if (triggerTemplate(); as tpl) {
            <ng-container [ngTemplateOutlet]="tpl.templateRef" [ngTemplateOutletContext]="triggerContext()" />
          } @else {
            <span class="tr-model-selector__trigger-content">
              @if (isStringIcon(snapshot().currentOption?.icon)) {
                <img
                  [src]="asString(snapshot().currentOption?.icon)"
                  class="tr-model-selector__trigger-icon"
                  alt=""
                  aria-hidden="true"
                />
              } @else if (isRawSvgIcon(snapshot().currentOption?.icon)) {
                <svg
                  [trSvgIcon]="asRawSvgIcon(snapshot().currentOption?.icon)"
                  class="tr-model-selector__trigger-icon"
                  aria-hidden="true"
                  focusable="false"
                ></svg>
              } @else if (isTemplateIcon(snapshot().currentOption?.icon)) {
                <span class="tr-model-selector__trigger-icon" aria-hidden="true">
                  <ng-container [ngTemplateOutlet]="asTemplateIcon(snapshot().currentOption?.icon)" />
                </span>
              }
              <span class="tr-model-selector__trigger-label">{{ snapshot().triggerText }}</span>
            </span>
            <svg
              [trSvgIcon]="arrowDownIcon"
              class="tr-model-selector__trigger-chevron"
              aria-hidden="true"
              focusable="false"
            ></svg>
          }
        </button>
      </span>
    </div>

    <ng-template #dropdownTemplate>
      <div class="tr-model-selector__dropdown-wrapper" [class.is-positioned]="isPositioned()">
        <div class="tr-model-selector__dropdown-surface">
          <div
            [class]="panelClassName()"
            [style.--tr-model-selector-open-min-width]="openMinWidthPx()"
            (keydown)="onPanelKeydown($event)"
          >
            @if (headerTemplate(); as tpl) {
              <div class="tr-model-selector__header">
                <ng-container [ngTemplateOutlet]="tpl.templateRef" [ngTemplateOutletContext]="headerContext()" />
              </div>
            }

            @if (searchable()) {
              <div class="tr-model-selector__search">
                <svg
                  [trSvgIcon]="searchIcon"
                  class="tr-model-selector__search-icon"
                  aria-hidden="true"
                  focusable="false"
                ></svg>
                <input
                  type="text"
                  class="tr-model-selector__search-input"
                  data-model-selector-search-input
                  role="combobox"
                  [value]="snapshot().query"
                  [placeholder]="searchPlaceholder()"
                  [attr.aria-label]="searchPlaceholder()"
                  [attr.aria-controls]="listboxId"
                  [attr.aria-activedescendant]="activeDescendantId()"
                  aria-autocomplete="list"
                  aria-expanded="true"
                  aria-haspopup="listbox"
                  autocomplete="off"
                  [attr.spellcheck]="false"
                  (input)="onSearchInput($event)"
                  (keydown)="onSearchKeydown($event)"
                />
              </div>
            }

            @if (snapshot().isEmpty) {
              <div class="tr-model-selector__empty" role="status" aria-live="polite">
                @if (emptyTemplate(); as tpl) {
                  <ng-container [ngTemplateOutlet]="tpl.templateRef" [ngTemplateOutletContext]="emptyContext()" />
                } @else {
                  <svg
                    [trSvgIcon]="noDataIcon"
                    class="tr-model-selector__empty-icon"
                    aria-hidden="true"
                    focusable="false"
                  ></svg>
                  <span>{{ emptyText() }}</span>
                }
              </div>
            }

            <div
              [id]="listboxId"
              class="tr-model-selector__content"
              [class.is-empty]="snapshot().isEmpty"
              role="listbox"
              tabindex="-1"
              [attr.aria-label]="placeholder()"
              [attr.aria-activedescendant]="searchable() ? null : activeDescendantId()"
              (keydown)="onListboxKeydown($event)"
            >
              @for (group of snapshot().groups; track group.key) {
                <div
                  class="tr-model-selector__group"
                  [attr.role]="group.label ? 'group' : 'presentation'"
                  [attr.aria-labelledby]="group.label ? idPrefix + '-group-' + group.index : null"
                >
                  @if (group.label) {
                    <div [id]="idPrefix + '-group-' + group.index" class="tr-model-selector__group-title">
                      {{ group.label }}
                    </div>
                  }

                  @for (option of group.items; track option.key) {
                    <div
                      [id]="idPrefix + '-option-' + option.index"
                      class="tr-model-selector__option"
                      [class.is-selected]="snapshot().selectedValue === option.id"
                      [class.is-highlighted]="snapshot().highlightedKey === option.key"
                      [class.is-disabled]="option.disabled"
                      [attr.data-model-selector-option-key]="option.key"
                      role="option"
                      [attr.aria-selected]="snapshot().selectedValue === option.id"
                      [attr.aria-disabled]="option.disabled ? 'true' : null"
                      [attr.aria-describedby]="
                        option.description && !itemTemplate()
                          ? idPrefix + '-option-' + option.index + '-description'
                          : null
                      "
                      (mouseenter)="onOptionHover(option.key, option.disabled)"
                      (mousedown)="$event.preventDefault()"
                      (click)="onOptionClick(option.id, option.disabled)"
                    >
                      @if (itemTemplate(); as tpl) {
                        <ng-container
                          [ngTemplateOutlet]="tpl.templateRef"
                          [ngTemplateOutletContext]="
                            buildItemContext(
                              option.raw,
                              snapshot().selectedValue === option.id,
                              snapshot().highlightedKey === option.key
                            )
                          "
                        />
                      } @else {
                        <span class="tr-model-selector__option-main">
                          @if (isStringIcon(option.icon)) {
                            <img
                              [src]="asString(option.icon)"
                              class="tr-model-selector__option-icon"
                              alt=""
                              aria-hidden="true"
                            />
                          } @else if (isRawSvgIcon(option.icon)) {
                            <svg
                              [trSvgIcon]="asRawSvgIcon(option.icon)"
                              class="tr-model-selector__option-icon"
                              aria-hidden="true"
                              focusable="false"
                            ></svg>
                          } @else if (isTemplateIcon(option.icon)) {
                            <span class="tr-model-selector__option-icon" aria-hidden="true">
                              <ng-container [ngTemplateOutlet]="asTemplateIcon(option.icon)" />
                            </span>
                          }
                          <span class="tr-model-selector__option-text">
                            <span class="tr-model-selector__option-label" [title]="option.label">
                              {{ option.label }}
                            </span>
                            @if (option.description) {
                              <span
                                [id]="idPrefix + '-option-' + option.index + '-description'"
                                class="tr-model-selector__option-description"
                                [title]="option.description"
                              >
                                {{ option.description }}
                              </span>
                            }
                          </span>
                        </span>
                        <svg
                          [trSvgIcon]="checkIcon"
                          class="tr-model-selector__option-check"
                          aria-hidden="true"
                          focusable="false"
                        ></svg>
                      }
                    </div>
                  }
                </div>
              }
            </div>

            @if (footerTemplate() || snapshot().currentFields.length > 0) {
              <div class="tr-model-selector__footer">
                @if (footerTemplate(); as tpl) {
                  <ng-container [ngTemplateOutlet]="tpl.templateRef" [ngTemplateOutletContext]="footerContext()" />
                } @else {
                  <div class="tr-model-selector__fields">
                    @for (field of snapshot().currentFields; track field.key) {
                      <div class="tr-model-selector__field" [attr.data-field-key]="field.key">
                        <span class="tr-model-selector__field-label">{{ field.label }}</span>
                        @if (field.type === 'switch') {
                          <button
                            type="button"
                            role="switch"
                            class="tr-model-selector__field-switch"
                            [attr.aria-label]="field.label"
                            [attr.aria-checked]="snapshot().currentValues[field.key] === true"
                            [disabled]="!!snapshot().currentOption?.disabled || !!field.disabled"
                            (click)="onSetFeatureValue(field.key, snapshot().currentValues[field.key] !== true)"
                          >
                            <span></span>
                          </button>
                        } @else {
                          <div class="tr-model-selector__field-options" role="group" [attr.aria-label]="field.label">
                            @for (fieldOption of field.options; track fieldOption.value) {
                              <button
                                type="button"
                                class="tr-model-selector__field-option"
                                [class.is-active]="snapshot().currentValues[field.key] === fieldOption.value"
                                [disabled]="
                                  !!snapshot().currentOption?.disabled || !!field.disabled || !!fieldOption.disabled
                                "
                                [attr.aria-pressed]="snapshot().currentValues[field.key] === fieldOption.value"
                                (click)="onSetFeatureValue(field.key, fieldOption.value)"
                              >
                                {{ fieldOption.label }}
                              </button>
                            }
                            @if (snapshot().currentValues[field.key] === undefined) {
                              <span class="tr-model-selector__field-empty" role="status">—</span>
                            }
                          </div>
                        }
                      </div>
                    }
                  </div>
                }
              </div>
            }
          </div>
        </div>
      </div>
    </ng-template>
  `,
})
export class TrModelSelectorComponent implements OnInit {
  private readonly vcr = inject(ViewContainerRef)
  private readonly destroyRef = inject(DestroyRef)

  // Signal Inputs
  readonly models = input<readonly AngularModelSelectorOption[]>([])
  readonly modelValue = input<string | null | undefined>(undefined)
  readonly defaultValue = input<string | null>(MODEL_SELECTOR_DEFAULTS.defaultValue)
  readonly featureValues = input<ModelSelectorFeatureValues | undefined>(undefined)
  readonly defaultFeatureValues = input<ModelSelectorFeatureValues | undefined>(undefined)
  readonly renderTriggerText = input<((context: AngularModelSelectorTriggerTextContext) => string) | undefined>(
    undefined,
  )
  readonly open = input<boolean | undefined>(undefined)
  readonly defaultOpen = input<boolean>(MODEL_SELECTOR_DEFAULTS.defaultOpen)
  readonly closeOnSelect = input<boolean>(MODEL_SELECTOR_DEFAULTS.closeOnSelect)
  readonly disabled = input<boolean>(MODEL_SELECTOR_DEFAULTS.disabled)
  readonly searchable = input<boolean>(MODEL_SELECTOR_DEFAULTS.searchable)
  readonly placeholder = input<string>(MODEL_SELECTOR_DEFAULTS.placeholder)
  readonly searchPlaceholder = input<string>(MODEL_SELECTOR_DEFAULTS.searchPlaceholder)
  readonly emptyText = input<string>(MODEL_SELECTOR_DEFAULTS.emptyText)
  readonly filterMethod = input<AngularModelSelectorFilterMethod | undefined>(undefined)
  readonly variant = input<ModelSelectorVariant>(MODEL_SELECTOR_DEFAULTS.variant)
  readonly size = input<ModelSelectorSize>(MODEL_SELECTOR_DEFAULTS.size)
  readonly placement = input<Placement>(MODEL_SELECTOR_DEFAULTS.placement)
  readonly offset = input<number>(MODEL_SELECTOR_DEFAULTS.offset)
  readonly appendTo = input<string | HTMLElement | undefined>(undefined)
  readonly panelClass = input<ModelSelectorPanelClass | undefined>(undefined)

  // Signal Outputs
  readonly modelValueChange = output<string | null>()
  readonly openChange = output<boolean>()
  readonly selectionChange = output<AngularModelSelectorSelectionChangeEvent>()

  // Signal Queries
  private readonly referenceElRef = viewChild<ElementRef<HTMLElement>>('referenceEl')
  private readonly dropdownTemplateRef = viewChild<TemplateRef<unknown>>('dropdownTemplate')
  readonly triggerTemplate = contentChild(TrModelSelectorTriggerDirective)
  readonly itemTemplate = contentChild(TrModelSelectorItemDirective)
  readonly emptyTemplate = contentChild(TrModelSelectorEmptyDirective)
  readonly headerTemplate = contentChild(TrModelSelectorHeaderDirective)
  readonly footerTemplate = contentChild(TrModelSelectorFooterDirective)

  // Trusted build-time SVG icon descriptors
  readonly arrowDownIcon = IconArrowDown
  readonly searchIcon = IconSearch
  readonly noDataIcon = IconNoData
  readonly checkIcon = IconCheck

  // Unique per-instance IDs
  readonly idPrefix = `tr-model-selector-ng-${++nextAngularInstanceId}`
  readonly listboxId = `${this.idPrefix}-listbox`

  // Per-instance Headless Core Store (initialized on ngOnInit once initial inputs are bound)
  private store: ModelSelectorStore<AngularModelSelectorIcon> | null = null
  private unsubscribeStore: (() => void) | null = null
  private valueControlled = false
  private openControlled = false
  private featureValuesControlled = false

  // Reactive internal signals
  private readonly internalRevision = signal(0)
  private readonly layoutModeRevision = signal(0)
  readonly isPositioned = signal(false)
  readonly openMinWidth = signal<number | null>(null)

  // Portal & DOM observer handles
  private portalView: EmbeddedViewRef<unknown> | null = null
  private portalRootEl: HTMLElement | null = null
  private portalMountTarget: HTMLElement | ShadowRoot | null = null
  private stopFloating: (() => void) | null = null
  private stopMinWidth: (() => void) | null = null
  private stopFocusInListener: (() => void) | null = null
  private stopLayoutModeObserver: (() => void) | null = null
  private pendingFocusRestore: boolean | null = null
  private isRequestingClose = false
  private pendingClose = false
  private lastCloseAt = 0
  private focusInsideFloating = false
  private prevOpen = false
  private prevSearchable: boolean | null = null
  private needsInitialFocus = false
  private pendingFocusFrame: { window: Window; id: number } | null = null
  private skipScrollForKey: string | null = null

  private readonly coreConfig = computed<ModelSelectorCoreConfig<AngularModelSelectorIcon>>(() => ({
    models: this.models(),
    value: this.modelValue(),
    defaultValue: this.defaultValue(),
    valueControlled: this.modelValue() !== undefined,
    featureValues: this.featureValues(),
    defaultFeatureValues: this.defaultFeatureValues(),
    featureValuesControlled: this.featureValues() !== undefined,
    open: this.open(),
    defaultOpen: this.defaultOpen(),
    openControlled: this.open() !== undefined,
    closeOnSelect: this.closeOnSelect(),
    disabled: this.disabled(),
    searchable: this.searchable(),
    placeholder: this.placeholder(),
    searchPlaceholder: this.searchPlaceholder(),
    emptyText: this.emptyText(),
    filterMethod: this.filterMethod(),
    renderTriggerText: this.renderTriggerText(),
    devWarnings: isDevMode(),
    onValueChange: (val) => this.modelValueChange.emit(val),
    onOpenChange: (nextOpen) => this.openChange.emit(nextOpen),
    onChange: (current, previous) => this.selectionChange.emit({ current, previous }),
  }))

  readonly snapshot = computed<ModelSelectorDerivedState<AngularModelSelectorIcon>>(() => {
    void this.internalRevision()
    const config = this.coreConfig()
    const store = this.ensureStore()
    return store.deriveSnapshot(config)
  })

  readonly isOpen = computed(() => this.snapshot().isOpen)
  readonly highlightedKey = computed(() => this.snapshot().highlightedKey)

  readonly rootClassName = computed(
    () => `tr-model-selector tr-model-selector--${this.variant()} tr-model-selector--${this.size()}`,
  )

  readonly triggerClassName = computed(() =>
    [
      'tr-model-selector__trigger',
      `tr-model-selector__trigger--${this.variant()}`,
      `tr-model-selector__trigger--${this.size()}`,
      this.snapshot().isOpen ? 'is-open' : '',
    ]
      .filter(Boolean)
      .join(' '),
  )

  readonly panelClassName = computed(() =>
    ['tr-model-selector__panel', `tr-model-selector__panel--${this.size()}`, ...normalizePanelClass(this.panelClass())]
      .filter(Boolean)
      .join(' '),
  )

  readonly openMinWidthPx = computed(() => {
    const width = this.openMinWidth()
    return width === null ? null : `${width}px`
  })

  readonly activeDescendantId = computed(() => {
    const option = this.snapshot().highlightedOption
    return option ? `${this.idPrefix}-option-${option.index}` : null
  })

  readonly triggerContext = computed<AngularModelSelectorTriggerTemplateContext>(() => {
    const s = this.snapshot()
    const option = s.currentOption?.raw ?? null
    return {
      $implicit: option,
      option,
      label: s.triggerLabel,
      open: s.isOpen,
      featureValues: s.currentValues,
      text: s.triggerText,
    }
  })

  readonly headerContext = computed<AngularModelSelectorHeaderTemplateContext>(() => {
    const s = this.snapshot()
    const option = s.currentOption?.raw ?? null
    return {
      $implicit: option,
      option,
      query: s.query,
      close: () => this.requestClose(true),
    }
  })

  readonly emptyContext = computed<AngularModelSelectorEmptyTemplateContext>(() => {
    const query = this.snapshot().query
    return {
      $implicit: query,
      query,
    }
  })

  readonly footerContext = computed<AngularModelSelectorFooterTemplateContext>(() => {
    const s = this.snapshot()
    const option = s.currentOption?.raw ?? null
    return {
      $implicit: option,
      option,
      query: s.query,
      close: () => this.requestClose(true),
      values: s.currentValues,
      setFeatureValue: (key, value) => this.onSetFeatureValue(key, value),
      disabled: Boolean(s.currentOption?.disabled),
    }
  })

  constructor() {
    // Sync signal inputs into the imperative Headless Core store.
    effect(() => {
      const config = this.coreConfig()
      const store = untracked(() => this.ensureStore())
      store.syncConfig(config, { silentConfigOnly: true })
    })

    // Observe ancestor layout mode changes for Floating Layout overlay host resolution.
    effect((onCleanup) => {
      const referenceEl = this.referenceElRef()?.nativeElement
      if (!referenceEl) {
        return
      }
      const stop = observeLayoutMode(referenceEl, () => {
        this.layoutModeRevision.update((v) => v + 1)
      })
      this.stopLayoutModeObserver = stop
      onCleanup(() => {
        stop()
        if (this.stopLayoutModeObserver === stop) {
          this.stopLayoutModeObserver = null
        }
      })
    })

    // Mount / reposition / unmount floating portal when open state or floating config changes.
    effect(() => {
      const isOpen = this.isOpen()
      const referenceEl = this.referenceElRef()?.nativeElement ?? null
      const dropdownTpl = this.dropdownTemplateRef() ?? null
      const placement = this.placement()
      const offset = this.offset()
      const appendTo = this.appendTo()
      void this.layoutModeRevision()

      untracked(() => {
        const wasOpen = this.prevOpen
        this.prevOpen = isOpen

        if (!isOpen) {
          this.pendingClose = false
          const shouldRestoreFocus = this.pendingFocusRestore ?? this.focusInsideFloating
          this.pendingFocusRestore = null
          this.focusInsideFloating = false
          this.unmountPortal()

          if (wasOpen && shouldRestoreFocus) {
            queueMicrotask(() => focusTriggerInRoot(this.referenceElRef()?.nativeElement))
          }
          return
        }

        if (!wasOpen) {
          this.pendingFocusRestore = null
        }

        if (!referenceEl || !dropdownTpl) {
          return
        }

        const nextTarget = resolveOverlayTarget(referenceEl, { requestedTarget: appendTo })
        if (!this.portalView) {
          this.mountPortal(referenceEl, dropdownTpl, nextTarget, placement, offset)
        } else if (nextTarget !== this.portalMountTarget) {
          this.unmountPortal()
          this.mountPortal(referenceEl, dropdownTpl, nextTarget, placement, offset)
        } else {
          this.restartFloatingController(referenceEl, placement, offset)
        }
      })
    })

    // Focus primary target when searchable toggles while panel is open.
    effect(() => {
      const searchable = this.searchable()
      const isOpen = this.isOpen()
      untracked(() => {
        if (this.prevSearchable !== null && this.prevSearchable !== searchable && isOpen) {
          this.focusPrimaryInPortal()
        }
        this.prevSearchable = searchable
      })
    })

    // Keep highlighted option scrolled into view inside the portal listbox (skip pointer hover).
    effect(() => {
      const key = this.highlightedKey()
      const isOpen = this.isOpen()
      if (!isOpen || !key) {
        this.skipScrollForKey = null
        return
      }
      if (this.skipScrollForKey === key) {
        this.skipScrollForKey = null
        return
      }
      this.skipScrollForKey = null
      queueMicrotask(() => {
        const listbox = this.portalRootEl?.querySelector<HTMLElement>('.tr-model-selector__content')
        scrollOptionIntoView(listbox, key)
      })
    })

    this.destroyRef.onDestroy(() => {
      this.unsubscribeStore?.()
      this.unsubscribeStore = null
      this.stopLayoutModeObserver?.()
      this.stopLayoutModeObserver = null
      this.unmountPortal()
    })
  }

  ngOnInit(): void {
    this.ensureStore()
  }

  private ensureStore(): ModelSelectorStore<AngularModelSelectorIcon> {
    if (this.store) {
      return this.store
    }

    this.valueControlled = this.modelValue() !== undefined
    this.openControlled = this.open() !== undefined
    this.featureValuesControlled = this.featureValues() !== undefined

    this.store = createModelSelectorStore<AngularModelSelectorIcon>({
      models: this.models(),
      value: this.modelValue(),
      defaultValue: this.defaultValue(),
      valueControlled: this.valueControlled,
      featureValues: this.featureValues(),
      defaultFeatureValues: this.defaultFeatureValues(),
      featureValuesControlled: this.featureValuesControlled,
      open: this.open(),
      defaultOpen: this.defaultOpen(),
      openControlled: this.openControlled,
      closeOnSelect: this.closeOnSelect(),
      disabled: this.disabled(),
      searchable: this.searchable(),
      placeholder: this.placeholder(),
      searchPlaceholder: this.searchPlaceholder(),
      emptyText: this.emptyText(),
      filterMethod: this.filterMethod(),
      renderTriggerText: this.renderTriggerText(),
      devWarnings: isDevMode(),
      onValueChange: (val) => this.modelValueChange.emit(val),
      onOpenChange: (nextOpen) => this.openChange.emit(nextOpen),
      onChange: (current, previous) => this.selectionChange.emit({ current, previous }),
    })

    this.unsubscribeStore = this.store.subscribe(() => {
      this.internalRevision.update((v) => v + 1)
    })

    return this.store
  }

  private mountPortal(
    referenceEl: HTMLElement,
    dropdownTpl: TemplateRef<unknown>,
    target: HTMLElement | ShadowRoot | null,
    placement: Placement,
    offset: number,
  ): void {
    if (!target) {
      return
    }

    const view = this.vcr.createEmbeddedView(dropdownTpl)
    view.detectChanges()

    const rootEl = view.rootNodes.find((node): node is HTMLElement => node.nodeType === 1) ?? null
    if (!rootEl) {
      view.destroy()
      return
    }

    target.appendChild(rootEl)
    this.portalView = view
    this.portalRootEl = rootEl
    this.portalMountTarget = target

    const ownerDoc = referenceEl.ownerDocument
    const updateFocusInside = () => {
      const inside = isFocusInsideElement(this.portalRootEl, ownerDoc)
      this.focusInsideFloating = inside
      if (inside) {
        this.pendingFocusRestore = null
      }
    }
    const handleFocusOut = (event: FocusEvent) => {
      if (!this.portalRootEl) {
        this.focusInsideFloating = false
        return
      }
      const nextTarget = event.relatedTarget
      const NodeCtor = ownerDoc.defaultView?.Node
      this.focusInsideFloating = Boolean(
        NodeCtor && nextTarget instanceof NodeCtor && this.portalRootEl.contains(nextTarget),
      )
    }
    updateFocusInside()
    ownerDoc.addEventListener('focusin', updateFocusInside, true)
    ownerDoc.addEventListener('focusout', handleFocusOut, true)
    this.stopFocusInListener = () => {
      ownerDoc.removeEventListener('focusin', updateFocusInside, true)
      ownerDoc.removeEventListener('focusout', handleFocusOut, true)
    }

    const panelEl = rootEl.querySelector<HTMLElement>('.tr-model-selector__panel')
    if (panelEl) {
      this.stopMinWidth = observePanelMinWidth(panelEl, (width) => {
        this.openMinWidth.set(width)
      })
    }

    this.needsInitialFocus = true
    this.restartFloatingController(referenceEl, placement, offset)
  }

  private restartFloatingController(referenceEl: HTMLElement, placement: Placement, offset: number): void {
    this.stopFloating?.()
    this.stopFloating = null

    if (!this.portalRootEl) {
      return
    }

    this.stopFloating = createFloatingController({
      reference: referenceEl,
      floating: this.portalRootEl,
      placement,
      offsetValue: offset,
      cssVarPrefix: '--tr-model-selector',
      onPositionedChange: (positioned) => {
        this.isPositioned.set(positioned)
        if (positioned && this.needsInitialFocus && this.portalRootEl) {
          this.needsInitialFocus = false
          this.portalView?.detectChanges()
          this.focusPrimaryInPortal()
        }
      },
      onOutsidePointerDown: () => {
        this.requestClose(false)
      },
    })
  }

  private clearPendingFocusFrame(): void {
    if (this.pendingFocusFrame) {
      this.pendingFocusFrame.window.cancelAnimationFrame(this.pendingFocusFrame.id)
      this.pendingFocusFrame = null
    }
  }

  private unmountPortal(): void {
    this.clearPendingFocusFrame()
    this.needsInitialFocus = false
    this.stopFloating?.()
    this.stopFloating = null
    this.stopMinWidth?.()
    this.stopMinWidth = null
    this.stopFocusInListener?.()
    this.stopFocusInListener = null
    this.isPositioned.set(false)
    this.openMinWidth.set(null)
    this.portalMountTarget = null

    if (this.portalRootEl?.parentNode) {
      this.portalRootEl.parentNode.removeChild(this.portalRootEl)
    }
    this.portalRootEl = null

    if (this.portalView) {
      this.portalView.destroy()
      this.portalView = null
    }
  }

  private focusPrimaryInPortal(): void {
    const root = this.portalRootEl
    if (!root) {
      return
    }
    this.clearPendingFocusFrame()
    const focusNow = () => {
      this.pendingFocusFrame = null
      if (!this.portalRootEl) return
      const target = this.searchable()
        ? this.portalRootEl.querySelector<HTMLInputElement>('[data-model-selector-search-input]')
        : this.portalRootEl.querySelector<HTMLElement>('.tr-model-selector__content')
      target?.focus({ preventScroll: true })
    }

    const ownerWindow = root.ownerDocument.defaultView
    if (ownerWindow && typeof ownerWindow.requestAnimationFrame === 'function') {
      this.pendingFocusFrame = {
        window: ownerWindow,
        id: ownerWindow.requestAnimationFrame(focusNow),
      }
    } else {
      focusNow()
    }
  }

  requestClose(restoreFocus: boolean): void {
    const store = this.ensureStore()
    if (!this.snapshot().isOpen || this.isRequestingClose) {
      return
    }

    const previousIntent = this.pendingFocusRestore
    this.pendingFocusRestore = restoreFocus
    this.isRequestingClose = true
    try {
      const didRequest = store.requestClose()
      if (!didRequest) {
        this.pendingFocusRestore = previousIntent
        this.pendingClose = false
      } else {
        const effectiveOpen = this.snapshot().isOpen
        this.pendingClose = !effectiveOpen
        if (effectiveOpen) this.lastCloseAt = 0
        else this.lastCloseAt = Date.now()
      }
    } finally {
      this.isRequestingClose = false
    }
  }

  onTriggerClick(): void {
    if (this.pendingClose) {
      this.pendingClose = false
      this.unmountPortal()
      this.layoutModeRevision.update((value) => value + 1)
      this.ensureStore().requestOpen()
      return
    }
    if (Date.now() - this.lastCloseAt < 500 && !this.portalView) {
      this.lastCloseAt = 0
      this.layoutModeRevision.update((value) => value + 1)
      this.ensureStore().requestOpen()
      return
    }
    const open = this.snapshot().isOpen
    if (open && !this.portalView) {
      // A close/select transition can update the Core snapshot one render before
      // the portal effect removes its old view. Reconcile that transient state
      // instead of treating the next click as another close request.
      this.layoutModeRevision.update((value) => value + 1)
      this.ensureStore().requestClose()
      queueMicrotask(() => this.ensureStore().requestOpen())
    } else if (open) {
      this.requestClose(false)
    } else {
      // Re-resolve the portal target synchronously when a trigger is used immediately
      // after a Layout mode switch, before the ancestor MutationObserver callback runs.
      this.unmountPortal()
      this.layoutModeRevision.update((value) => value + 1)
      this.ensureStore().requestOpen()
    }
  }

  onTriggerKeydown(event: KeyboardEvent): void {
    handleTriggerKeydown(event, {
      onEnter: () => {
        this.layoutModeRevision.update((value) => value + 1)
        this.ensureStore().requestOpen()
      },
    })
  }

  onSearchInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value
    this.ensureStore().setQuery(value)
  }

  onSearchKeydown(event: KeyboardEvent): void {
    handleSearchKeydown(event, {
      onMoveHighlight: (step) => this.ensureStore().moveHighlight(step),
      onSelectHighlighted: () => this.selectHighlighted(),
      onClose: () => this.requestClose(true),
    })
  }

  onListboxKeydown(event: KeyboardEvent): void {
    handleListboxKeydown(event, {
      onMoveHighlight: (step) => this.ensureStore().moveHighlight(step),
      onHighlightBoundary: (boundary) => this.ensureStore().highlightBoundary(boundary),
      onSelectHighlighted: () => this.selectHighlighted(),
    })
  }

  onPanelKeydown(event: KeyboardEvent): void {
    handlePanelKeydown(event, {
      onClose: () => this.requestClose(true),
    })
  }

  onOptionHover(key: string, disabled: boolean): void {
    if (!disabled && key !== this.highlightedKey()) {
      this.skipScrollForKey = key
      this.ensureStore().setHighlightedKey(key)
    }
  }

  onOptionClick(optionId: string, disabled: boolean): void {
    if (disabled) {
      return
    }
    const result = this.ensureStore().selectOption(optionId)
    if (result.shouldClose) {
      this.requestClose(true)
    }
  }

  onSetFeatureValue(key: string, value: ModelSelectorFeatureValue): void {
    this.ensureStore().setFeatureValue(key, value)
  }

  private selectHighlighted(): void {
    const result = this.ensureStore().selectHighlightedOption()
    if (result.shouldClose) {
      this.requestClose(true)
    }
  }

  buildItemContext(
    option: AngularModelSelectorOption,
    selected: boolean,
    highlighted: boolean,
  ): AngularModelSelectorItemTemplateContext {
    return {
      $implicit: option,
      option,
      selected,
      highlighted,
    }
  }

  isStringIcon(icon: AngularModelSelectorIcon | string | undefined): icon is string {
    return typeof icon === 'string'
  }

  asString(icon: AngularModelSelectorIcon | string | undefined): string {
    return typeof icon === 'string' ? icon : ''
  }

  isRawSvgIcon(icon: AngularModelSelectorIcon | string | undefined): icon is RawSvgIconDescriptor {
    return isRawSvgIconDescriptor(icon)
  }

  asRawSvgIcon(icon: AngularModelSelectorIcon | string | undefined): RawSvgIconDescriptor {
    return icon as RawSvgIconDescriptor
  }

  isTemplateIcon(icon: AngularModelSelectorIcon | string | undefined): icon is TemplateRef<unknown> {
    return icon instanceof TemplateRef
  }

  asTemplateIcon(icon: AngularModelSelectorIcon | string | undefined): TemplateRef<unknown> {
    return icon as TemplateRef<unknown>
  }
}
