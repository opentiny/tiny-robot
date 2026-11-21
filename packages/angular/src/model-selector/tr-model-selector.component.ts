import { CommonModule, NgTemplateOutlet } from '@angular/common'
import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ContentChild,
  ElementRef,
  EmbeddedViewRef,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  OnInit,
  Output,
  SimpleChanges,
  TemplateRef,
  ViewChild,
  ViewContainerRef,
  computed,
  inject,
  signal,
} from '@angular/core'
import {
  MODEL_SELECTOR_DEFAULTS,
  createFloatingController,
  createModelSelectorStore,
  focusTriggerInRoot,
  handleListboxKeydown,
  handlePanelKeydown,
  handleSearchKeydown,
  handleTriggerKeydown,
  isFocusInsideElement,
  normalizePanelClass,
  observeLayoutMode,
  observePanelMinWidth,
  resolveOverlayTarget,
  scrollOptionIntoView,
  type ModelSelectorCoreConfig,
  type ModelSelectorDerivedState,
  type ModelSelectorFeatureValue,
  type ModelSelectorFeatureValues,
  type ModelSelectorPanelClass,
  type ModelSelectorSize,
  type ModelSelectorSnapshot,
  type ModelSelectorStore,
  type ModelSelectorVariant,
  type Placement,
} from '@opentiny/tiny-robot-core'
import {
  IconArrowDown,
  IconCheck,
  IconNoData,
  IconSearch,
  type RawSvgIconDescriptor,
} from '@opentiny/tiny-robot-svgs/raw'
import { TrSvgIconDirective } from '../svg-icon/tr-svg-icon.directive'
import {
  TrModelSelectorEmptyDirective,
  TrModelSelectorFooterDirective,
  TrModelSelectorHeaderDirective,
  TrModelSelectorItemDirective,
  TrModelSelectorTriggerDirective,
} from './directives'
import {
  isRawSvgIconDescriptor,
  type AngularModelSelectorEmptyTemplateContext,
  type AngularModelSelectorFilterMethod,
  type AngularModelSelectorFooterTemplateContext,
  type AngularModelSelectorHeaderTemplateContext,
  type AngularModelSelectorIcon,
  type AngularModelSelectorItemTemplateContext,
  type AngularModelSelectorOption,
  type AngularModelSelectorTriggerTemplateContext,
  type AngularModelSelectorTriggerTextContext,
} from './types'

let nextAngularInstanceId = 0

@Component({
  selector: 'tr-model-selector',
  standalone: true,
  imports: [CommonModule, NgTemplateOutlet, TrSvgIconDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    style: 'display: contents',
  },
  template: `
    <div
      class="tr-model-selector"
      [class]="'tr-model-selector tr-model-selector--' + variant + ' tr-model-selector--' + size"
    >
      <span #referenceEl class="tr-model-selector__anchor">
        <button
          type="button"
          class="tr-model-selector__trigger"
          [class]="
            'tr-model-selector__trigger tr-model-selector__trigger--' +
            variant +
            ' tr-model-selector__trigger--' +
            size +
            (snapshot().isOpen ? ' is-open' : '')
          "
          [title]="snapshot().triggerText"
          [disabled]="disabled"
          [attr.aria-label]="snapshot().triggerText"
          [attr.aria-expanded]="snapshot().isOpen"
          [attr.aria-controls]="listboxId"
          aria-haspopup="listbox"
          (click)="onTriggerClick()"
          (keydown)="onTriggerKeydown($event)"
        >
          @if (triggerTemplate) {
            <ng-container
              [ngTemplateOutlet]="triggerTemplate.templateRef"
              [ngTemplateOutletContext]="triggerContext()"
            />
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
                <ng-container [ngTemplateOutlet]="asTemplateIcon(snapshot().currentOption?.icon)" />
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
      <div #floatingEl class="tr-model-selector__dropdown-wrapper" [class.is-positioned]="isPositioned()">
        <div class="tr-model-selector__dropdown-surface">
          <div
            #panelEl
            [class]="panelClassList"
            [style.--tr-model-selector-open-min-width]="openMinWidthCss()"
            (keydown)="onPanelKeydown($event)"
          >
            @if (headerTemplate) {
              <div class="tr-model-selector__header">
                <ng-container
                  [ngTemplateOutlet]="headerTemplate.templateRef"
                  [ngTemplateOutletContext]="headerContext()"
                />
              </div>
            }

            @if (searchable) {
              <div class="tr-model-selector__search">
                <svg
                  [trSvgIcon]="searchIcon"
                  class="tr-model-selector__search-icon"
                  aria-hidden="true"
                  focusable="false"
                ></svg>
                <input
                  #searchInputEl
                  type="text"
                  class="tr-model-selector__search-input"
                  data-model-selector-search-input
                  role="combobox"
                  [value]="snapshot().query"
                  [placeholder]="searchPlaceholder"
                  [attr.aria-label]="searchPlaceholder"
                  [attr.aria-controls]="listboxId"
                  [attr.aria-activedescendant]="activeDescendantId()"
                  aria-autocomplete="list"
                  aria-expanded="true"
                  aria-haspopup="listbox"
                  autocomplete="off"
                  [spellcheck]="false"
                  (input)="onSearchInput($event)"
                  (keydown)="onSearchKeydown($event)"
                />
              </div>
            }

            @if (snapshot().isEmpty) {
              <div class="tr-model-selector__empty" role="status" aria-live="polite">
                @if (emptyTemplate) {
                  <ng-container
                    [ngTemplateOutlet]="emptyTemplate.templateRef"
                    [ngTemplateOutletContext]="emptyContext()"
                  />
                } @else {
                  <svg
                    [trSvgIcon]="noDataIcon"
                    class="tr-model-selector__empty-icon"
                    aria-hidden="true"
                    focusable="false"
                  ></svg>
                  <span>{{ emptyText }}</span>
                }
              </div>
            }

            <div
              #listboxEl
              [id]="listboxId"
              class="tr-model-selector__content"
              [class.is-empty]="snapshot().isEmpty"
              role="listbox"
              tabindex="-1"
              [attr.aria-label]="placeholder"
              [attr.aria-activedescendant]="searchable ? null : activeDescendantId()"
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
                        option.description && !itemTemplate
                          ? idPrefix + '-option-' + option.index + '-description'
                          : null
                      "
                      (mouseenter)="onOptionHover(option.key, option.disabled)"
                      (mousedown)="$event.preventDefault()"
                      (click)="onOptionClick(option.raw, option.disabled)"
                    >
                      @if (itemTemplate) {
                        <ng-container
                          [ngTemplateOutlet]="itemTemplate.templateRef"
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
                            <ng-container [ngTemplateOutlet]="asTemplateIcon(option.icon)" />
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

            @if (footerTemplate || snapshot().currentFields.length > 0) {
              <div class="tr-model-selector__footer">
                @if (footerTemplate) {
                  <ng-container
                    [ngTemplateOutlet]="footerTemplate.templateRef"
                    [ngTemplateOutletContext]="footerContext()"
                  />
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
                            [disabled]="Boolean(snapshot().currentOption?.disabled) || Boolean(field.disabled)"
                            (click)="onSetFeatureValue(field.key, snapshot().currentValues[field.key] !== true)"
                          >
                            <span></span>
                          </button>
                        } @else {
                          <div class="tr-model-selector__field-options" role="group" [attr.aria-label]="field.label">
                            @for (fieldOpt of field.options; track fieldOpt.value) {
                              <button
                                type="button"
                                class="tr-model-selector__field-option"
                                [class.is-active]="snapshot().currentValues[field.key] === fieldOpt.value"
                                [disabled]="
                                  Boolean(snapshot().currentOption?.disabled) ||
                                  Boolean(field.disabled) ||
                                  Boolean(fieldOpt.disabled)
                                "
                                [attr.aria-pressed]="snapshot().currentValues[field.key] === fieldOpt.value"
                                (click)="onSetFeatureValue(field.key, fieldOpt.value)"
                              >
                                {{ fieldOpt.label }}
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
export class TrModelSelectorComponent implements OnInit, OnChanges, AfterViewInit, OnDestroy {
  @Input() models: readonly AngularModelSelectorOption[] = []
  @Input() modelValue?: string | null
  @Input() defaultValue: string | null = MODEL_SELECTOR_DEFAULTS.defaultValue
  @Input() featureValues?: ModelSelectorFeatureValues
  @Input() defaultFeatureValues?: ModelSelectorFeatureValues
  @Input() renderTriggerText?: (context: AngularModelSelectorTriggerTextContext) => string
  @Input() open?: boolean
  @Input() defaultOpen: boolean = MODEL_SELECTOR_DEFAULTS.defaultOpen
  @Input() closeOnSelect: boolean = MODEL_SELECTOR_DEFAULTS.closeOnSelect
  @Input() disabled: boolean = MODEL_SELECTOR_DEFAULTS.disabled
  @Input() searchable: boolean = MODEL_SELECTOR_DEFAULTS.searchable
  @Input() placeholder: string = MODEL_SELECTOR_DEFAULTS.placeholder
  @Input() searchPlaceholder: string = MODEL_SELECTOR_DEFAULTS.searchPlaceholder
  @Input() emptyText: string = MODEL_SELECTOR_DEFAULTS.emptyText
  @Input() filterMethod?: AngularModelSelectorFilterMethod
  @Input() variant: ModelSelectorVariant = MODEL_SELECTOR_DEFAULTS.variant
  @Input() size: ModelSelectorSize = MODEL_SELECTOR_DEFAULTS.size
  @Input() placement: Placement = MODEL_SELECTOR_DEFAULTS.placement
  @Input() offset: number = MODEL_SELECTOR_DEFAULTS.offset
  @Input() appendTo?: string | HTMLElement
  @Input() panelClass?: ModelSelectorPanelClass

  @Output() readonly modelValueChange = new EventEmitter<string | null>()
  @Output() readonly openChange = new EventEmitter<boolean>()
  @Output() readonly selectionChange = new EventEmitter<{
    current: ModelSelectorSnapshot
    previous: ModelSelectorSnapshot
  }>()

  @ContentChild(TrModelSelectorTriggerDirective) triggerTemplate?: TrModelSelectorTriggerDirective
  @ContentChild(TrModelSelectorItemDirective) itemTemplate?: TrModelSelectorItemDirective
  @ContentChild(TrModelSelectorEmptyDirective) emptyTemplate?: TrModelSelectorEmptyDirective
  @ContentChild(TrModelSelectorHeaderDirective) headerTemplate?: TrModelSelectorHeaderDirective
  @ContentChild(TrModelSelectorFooterDirective) footerTemplate?: TrModelSelectorFooterDirective

  @ViewChild('referenceEl', { static: true }) referenceElRef!: ElementRef<HTMLSpanElement>
  @ViewChild('dropdownTemplate', { static: true }) dropdownTemplateRef!: TemplateRef<unknown>

  readonly arrowDownIcon = IconArrowDown
  readonly searchIcon = IconSearch
  readonly noDataIcon = IconNoData
  readonly checkIcon = IconCheck

  readonly idPrefix = `tr-model-selector-ng-${++nextAngularInstanceId}`
  readonly listboxId = `${this.idPrefix}-listbox`
  readonly Boolean = Boolean

  private readonly vcr = inject(ViewContainerRef)

  private store!: ModelSelectorStore<AngularModelSelectorIcon>
  private unsubscribeStore: (() => void) | null = null
  private stopObservingLayout: (() => void) | null = null
  private stopFloating: (() => void) | null = null
  private stopMinWidth: (() => void) | null = null
  private portalView: EmbeddedViewRef<unknown> | null = null
  private portalRootEl: HTMLElement | null = null
  private viewReady = false
  private pendingFocusRestore: boolean | null = null
  private wasOpen = false
  private valueControlled = false
  private openControlled = false
  private featureValuesControlled = false

  readonly snapshot = signal<ModelSelectorDerivedState<AngularModelSelectorIcon>>(
    createModelSelectorStore<AngularModelSelectorIcon>().getSnapshot(),
  )
  readonly isPositioned = signal(false)
  readonly openMinWidth = signal<number | null>(null)

  readonly openMinWidthCss = computed(() => {
    const width = this.openMinWidth()
    return width === null ? null : `${width}px`
  })

  readonly activeDescendantId = computed(() => {
    const opt = this.snapshot().highlightedOption
    return opt ? `${this.idPrefix}-option-${opt.index}` : null
  })

  get panelClassList(): string {
    return [
      'tr-model-selector__panel',
      `tr-model-selector__panel--${this.size}`,
      ...normalizePanelClass(this.panelClass),
    ].join(' ')
  }

  readonly triggerContext = computed<AngularModelSelectorTriggerTemplateContext>(() => {
    const snap = this.snapshot()
    const opt = snap.currentOption?.raw ?? null
    return {
      $implicit: opt,
      option: opt,
      label: snap.triggerLabel,
      open: snap.isOpen,
      featureValues: snap.currentValues,
      text: snap.triggerText,
    }
  })

  readonly headerContext = computed<AngularModelSelectorHeaderTemplateContext>(() => {
    const snap = this.snapshot()
    const opt = snap.currentOption?.raw ?? null
    return {
      $implicit: opt,
      option: opt,
      query: snap.query,
      close: () => this.requestClose(true),
    }
  })

  readonly emptyContext = computed<AngularModelSelectorEmptyTemplateContext>(() => {
    const q = this.snapshot().query
    return {
      $implicit: q,
      query: q,
    }
  })

  readonly footerContext = computed<AngularModelSelectorFooterTemplateContext>(() => {
    const snap = this.snapshot()
    const opt = snap.currentOption?.raw ?? null
    return {
      $implicit: opt,
      option: opt,
      query: snap.query,
      close: () => this.requestClose(true),
      values: snap.currentValues,
      disabled: Boolean(snap.currentOption?.disabled),
      setFeatureValue: (key: string, value: ModelSelectorFeatureValue) => this.onSetFeatureValue(key, value),
    }
  })

  ngOnInit(): void {
    this.valueControlled = this.modelValue !== undefined
    this.openControlled = this.open !== undefined
    this.featureValuesControlled = this.featureValues !== undefined

    this.store = createModelSelectorStore<AngularModelSelectorIcon>(this.buildCoreConfig())
    this.snapshot.set(this.store.getSnapshot())
    this.wasOpen = this.snapshot().isOpen

    this.unsubscribeStore = this.store.subscribe(() => {
      this.handleStoreUpdate()
    })
  }

  ngAfterViewInit(): void {
    this.viewReady = true
    const refEl = this.referenceElRef?.nativeElement
    if (refEl) {
      this.stopObservingLayout = observeLayoutMode(refEl, () => {
        if (this.snapshot().isOpen) {
          this.remountPortal()
        }
      })
    }

    if (this.snapshot().isOpen) {
      this.mountPortal()
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (!this.store) {
      return
    }

    const prevSearchable = changes['searchable']?.previousValue
    this.store.syncConfig(this.buildCoreConfig())
    this.handleStoreUpdate()

    if (this.viewReady && this.snapshot().isOpen) {
      if (changes['placement'] || changes['offset'] || changes['appendTo']) {
        this.remountPortal()
      } else if (changes['searchable'] && prevSearchable !== this.searchable) {
        this.focusPrimaryInPortal()
      }
    }
  }

  ngOnDestroy(): void {
    this.unmountPortal()
    this.stopObservingLayout?.()
    this.stopObservingLayout = null
    this.unsubscribeStore?.()
    this.unsubscribeStore = null
  }

  private buildCoreConfig(): ModelSelectorCoreConfig<AngularModelSelectorIcon> {
    return {
      models: this.models,
      value: this.modelValue,
      defaultValue: this.defaultValue,
      valueControlled: this.valueControlled,
      featureValues: this.featureValues,
      defaultFeatureValues: this.defaultFeatureValues,
      featureValuesControlled: this.featureValuesControlled,
      open: this.open,
      defaultOpen: this.defaultOpen,
      openControlled: this.openControlled,
      closeOnSelect: this.closeOnSelect,
      disabled: this.disabled,
      searchable: this.searchable,
      placeholder: this.placeholder,
      searchPlaceholder: this.searchPlaceholder,
      emptyText: this.emptyText,
      filterMethod: this.filterMethod,
      renderTriggerText: this.renderTriggerText,
      devWarnings: false,
      onValueChange: (val) => this.modelValueChange.emit(val),
      onOpenChange: (nextOpen) => this.openChange.emit(nextOpen),
      onChange: (current, previous) => this.selectionChange.emit({ current, previous }),
    }
  }

  private handleStoreUpdate(): void {
    const nextSnap = this.store.getSnapshot()
    const prevKey = this.snapshot().highlightedKey
    this.snapshot.set(nextSnap)

    if (!this.viewReady) {
      this.wasOpen = nextSnap.isOpen
      return
    }

    if (nextSnap.isOpen && !this.wasOpen) {
      this.wasOpen = true
      this.mountPortal()
    } else if (!nextSnap.isOpen && this.wasOpen) {
      const shouldRestoreFocus =
        this.pendingFocusRestore ??
        isFocusInsideElement(this.portalRootEl, this.referenceElRef?.nativeElement.ownerDocument)
      this.pendingFocusRestore = null
      this.wasOpen = false
      this.unmountPortal()
      if (shouldRestoreFocus) {
        queueMicrotask(() => {
          focusTriggerInRoot(this.referenceElRef?.nativeElement)
        })
      }
    } else if (nextSnap.isOpen) {
      this.portalView?.detectChanges()
      if (nextSnap.highlightedKey && nextSnap.highlightedKey !== prevKey) {
        const listbox = this.portalRootEl?.querySelector<HTMLElement>('.tr-model-selector__content')
        scrollOptionIntoView(listbox, nextSnap.highlightedKey)
      }
    }
  }

  private mountPortal(): void {
    if (this.portalView || !this.viewReady) {
      return
    }

    const referenceEl = this.referenceElRef?.nativeElement
    const target = resolveOverlayTarget(referenceEl, { requestedTarget: this.appendTo })
    if (!referenceEl || !target) {
      return
    }

    this.openMinWidth.set(null)
    this.isPositioned.set(false)

    const view = this.vcr.createEmbeddedView(this.dropdownTemplateRef)
    view.detectChanges()

    const floatingEl = view.rootNodes.find((node): node is HTMLElement => node instanceof HTMLElement)
    if (!floatingEl) {
      view.destroy()
      return
    }

    target.appendChild(floatingEl)
    this.portalView = view
    this.portalRootEl = floatingEl

    const panelEl = floatingEl.querySelector<HTMLElement>('.tr-model-selector__panel')
    if (panelEl) {
      this.stopMinWidth = observePanelMinWidth(panelEl, (width) => {
        this.openMinWidth.set(width)
        this.portalView?.detectChanges()
      })
    }

    this.stopFloating = createFloatingController({
      reference: referenceEl,
      floating: floatingEl,
      placement: this.placement,
      offsetValue: this.offset,
      onPositionedChange: (positioned) => {
        this.isPositioned.set(positioned)
        this.portalView?.detectChanges()
      },
      onOutsidePointerDown: () => this.requestClose(false),
    })

    this.focusPrimaryInPortal()
  }

  private unmountPortal(): void {
    this.stopFloating?.()
    this.stopFloating = null
    this.stopMinWidth?.()
    this.stopMinWidth = null
    this.isPositioned.set(false)
    this.openMinWidth.set(null)

    if (this.portalRootEl?.parentNode) {
      this.portalRootEl.parentNode.removeChild(this.portalRootEl)
    }
    this.portalRootEl = null

    if (this.portalView) {
      this.portalView.destroy()
      this.portalView = null
    }
  }

  private remountPortal(): void {
    this.unmountPortal()
    if (this.snapshot().isOpen) {
      this.mountPortal()
    }
  }

  private focusPrimaryInPortal(): void {
    const root = this.portalRootEl
    if (!root) {
      return
    }
    const focusNow = () => {
      if (!this.portalRootEl) return
      const target = this.searchable
        ? this.portalRootEl.querySelector<HTMLInputElement>('[data-model-selector-search-input]')
        : this.portalRootEl.querySelector<HTMLElement>('.tr-model-selector__content')
      target?.focus({ preventScroll: true })
    }

    const ownerWindow = root.ownerDocument.defaultView
    if (ownerWindow && typeof ownerWindow.requestAnimationFrame === 'function') {
      ownerWindow.requestAnimationFrame(focusNow)
    } else {
      focusNow()
    }
  }

  requestClose(restoreFocus: boolean): void {
    if (!this.snapshot().isOpen || this.pendingFocusRestore !== null) {
      return
    }

    this.pendingFocusRestore = restoreFocus
    const didRequest = this.store.requestClose()
    if (!didRequest) {
      this.pendingFocusRestore = null
      return
    }

    const ownerWindow = this.referenceElRef?.nativeElement.ownerDocument.defaultView
    const resetRejected = () => {
      if (this.snapshot().isOpen && this.pendingFocusRestore === restoreFocus) {
        this.pendingFocusRestore = null
      }
    }
    if (ownerWindow) {
      ownerWindow.setTimeout(resetRejected, 0)
    } else {
      queueMicrotask(resetRejected)
    }
  }

  onTriggerClick(): void {
    if (this.snapshot().isOpen) {
      this.requestClose(false)
    } else {
      this.store.requestOpen()
    }
  }

  onTriggerKeydown(event: KeyboardEvent): void {
    handleTriggerKeydown(event, {
      onEnter: () => this.store.requestOpen(),
    })
  }

  onSearchInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value
    this.store.setQuery(value)
  }

  onSearchKeydown(event: KeyboardEvent): void {
    handleSearchKeydown(event, {
      onMoveHighlight: (step) => this.store.moveHighlight(step),
      onSelectHighlighted: () => this.selectHighlighted(),
      onClose: () => this.requestClose(true),
    })
  }

  onListboxKeydown(event: KeyboardEvent): void {
    handleListboxKeydown(event, {
      onMoveHighlight: (step) => this.store.moveHighlight(step),
      onHighlightBoundary: (boundary) => this.store.highlightBoundary(boundary),
      onSelectHighlighted: () => this.selectHighlighted(),
    })
  }

  onPanelKeydown(event: KeyboardEvent): void {
    handlePanelKeydown(event, {
      onClose: () => this.requestClose(true),
    })
  }

  onOptionHover(key: string, disabled: boolean): void {
    if (!disabled) {
      this.store.setHighlightedKey(key)
    }
  }

  onOptionClick(option: AngularModelSelectorOption, disabled: boolean): void {
    if (disabled) {
      return
    }
    const result = this.store.selectOption(option.id)
    if (result.shouldClose) {
      this.requestClose(true)
    }
  }

  onSetFeatureValue(key: string, value: ModelSelectorFeatureValue): void {
    this.store.setFeatureValue(key, value)
  }

  private selectHighlighted(): void {
    const result = this.store.selectHighlightedOption()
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
