import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  effect,
  ElementRef,
  inject,
  input,
  OnDestroy,
  output,
  signal,
  viewChild,
} from '@angular/core'
import {
  FLOATING_RESIZE_HANDLES,
  clampFloatingRect,
  clampFloatingRectByHandle,
  resolveFloatingConstraints,
  resolveFloatingRect,
  resolveFloatingStateFromRect,
  resolveViewportBounds,
  resizeFloatingRect,
  type LayoutAsideOpenDetail,
  type LayoutAsideOptions,
  type LayoutAsideResizeDetail,
  type LayoutFloatingOptions,
  type LayoutFloatingResizeHandle,
  type LayoutFloatingState,
  type LayoutFloatingRect,
  type LayoutMode,
  type LayoutSide,
} from '@opentiny/tiny-robot-core/layout'
import { TR_LAYOUT_CONTEXT, type LayoutContextValue } from './layout-context'

interface AsideState {
  open: boolean
  width: number
  options?: LayoutAsideOptions
}
const DEFAULTS = {
  left: { open: true, minWidth: 200, expandedWidth: 300, maxWidth: 560 },
  right: { open: false, minWidth: 240, expandedWidth: 320, maxWidth: 640 },
} as const

@Component({
  selector: 'tr-layout',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [{ provide: TR_LAYOUT_CONTEXT, useExisting: TrLayoutComponent }],
  host: { style: 'display: contents' },
  template: `
    <div
      #surface
      class="tr-layout"
      [class.tr-layout--floating]="mode() === 'floating'"
      [class.tr-layout--no-select]="interacting()"
      [class.tr-layout--left-dock]="hasLeftAside() && left().options?.mode !== 'drawer'"
      [class.tr-layout--left-drawer]="hasLeftAside() && left().options?.mode === 'drawer'"
      [class.tr-layout--left-expanded]="hasLeftAside() && left().open"
      [class.tr-layout--left-rail]="hasLeftAside() && !left().open && (left().options?.collapsedWidth ?? 0) > 0"
      [class.tr-layout--right-dock]="hasRightAside() && !rightDrawerFallback() && right().options?.mode !== 'drawer'"
      [class.tr-layout--right-drawer]="hasRightAside() && (rightDrawerFallback() || right().options?.mode === 'drawer')"
      [class.tr-layout--right-expanded]="hasRightAside() && right().open"
      [class.tr-layout--right-rail]="hasRightAside() && !right().open && (right().options?.collapsedWidth ?? 0) > 0"
      [attr.data-tr-layout-mode]="mode()"
      [attr.data-testid]="testId()"
      [style.left.px]="mode() === 'floating' ? rect().x : null"
      [style.top.px]="mode() === 'floating' ? rect().y : null"
      [style.width.px]="mode() === 'floating' ? rect().width : null"
      [style.height.px]="mode() === 'floating' ? rect().height : null"
      [style.--left-dock-width.px]="left().width"
      [style.--right-dock-width.px]="right().width"
      [style.--left-collapsed-width.px]="left().options?.collapsedWidth ?? 0"
      [style.--right-collapsed-width.px]="right().options?.collapsedWidth ?? 0"
      (pointermove)="pointerMove($event)"
      (pointerup)="pointerEnd()"
      (pointercancel)="pointerEnd()"
    >
      @if (mode() === 'floating') {
        <div class="tr-layout__overlay-host" data-tr-floating-overlay-host></div>
      }
      @if (mode() === 'floating' && (floatingOptions()?.draggable ?? true)) {
        <div class="tr-layout__drag-bar" data-tr-layout-drag-handle (pointerdown)="dragStart($event)"></div>
      }
      <div class="tr-layout__body" data-tr-floating-overlay-host>
        @if (hasLeftAside()) {
          <aside
            [class]="'tr-layout__aside ' + asideClass('left')"
            [attr.inert]="!left().open && (left().options?.collapsedWidth ?? 0) <= 0 ? '' : null"
          >
            @if (left().options?.resizable && left().open) {
              <div
                class="tr-layout__resize-trigger tr-layout__resize-trigger--left"
                data-tr-layout-resize-aside="left"
                (pointerdown)="asideResizePointerDown($event, 'left')"
              ></div>
            }
            <div class="tr-layout__aside-mask">
              <div class="tr-layout__aside-body"><ng-content select="[trLayoutLeftAside]"></ng-content></div>
            </div>
          </aside>
        }
        @if (hasHeader()) {
          <header class="tr-layout__header"><ng-content select="[trLayoutHeader]"></ng-content></header>
        }
        <main class="tr-layout__main"><ng-content select="[trLayoutMain]"></ng-content></main>
        @if (hasFooter()) {
          <footer class="tr-layout__footer"><ng-content select="[trLayoutFooter]"></ng-content></footer>
        }
        @if (hasRightAside()) {
          <aside
            [class]="'tr-layout__aside ' + asideClass('right')"
            [attr.inert]="!right().open && (right().options?.collapsedWidth ?? 0) <= 0 ? '' : null"
          >
            @if (right().options?.resizable && right().open && !rightDrawerFallback()) {
              <div
                class="tr-layout__resize-trigger tr-layout__resize-trigger--right"
                data-tr-layout-resize-aside="right"
                (pointerdown)="asideResizePointerDown($event, 'right')"
              ></div>
            }
            <div class="tr-layout__aside-mask">
              <div class="tr-layout__aside-body"><ng-content select="[trLayoutRightAside]"></ng-content></div>
            </div>
          </aside>
        }
        @if (
          (left().options?.mode === 'drawer' && left().open) ||
          ((rightDrawerFallback() || right().options?.mode === 'drawer') && right().open)
        ) {
          <div class="tr-layout__backdrop" aria-hidden="true" (pointerdown)="closeDrawers()"></div>
        }
      </div>
      @if (mode() === 'floating' && floatingOptions()?.resizable === true) {
        @for (handle of resizeHandles; track handle) {
          <div
            class="tr-layout__floating-resize-trigger"
            [class]="resizeClass(handle)"
            [attr.data-tr-layout-resize-handle]="handle"
            aria-hidden="true"
            (pointerdown)="resizeStart($event, handle)"
          >
            <span class="tr-layout__floating-resize-trigger-indicator"></span>
          </div>
        }
      }
    </div>
  `,
})
export class TrLayoutComponent implements LayoutContextValue, AfterViewInit, OnDestroy {
  readonly mode = input.required<LayoutMode>()
  readonly leftAside = input<LayoutAsideOptions>()
  readonly rightAside = input<LayoutAsideOptions>()
  readonly floatingState = input<LayoutFloatingState>()
  readonly defaultFloatingState = input<LayoutFloatingState>()
  readonly floatingOptions = input<LayoutFloatingOptions>()
  readonly rightAsideDrawerOnOverflow = input(false)
  readonly testId = input<string>()
  readonly floatingStateChange = output<LayoutFloatingState>({ alias: 'update:floatingState' })
  readonly floatingDragStart = output<LayoutFloatingState>({ alias: 'floating-drag-start' })
  readonly floatingDrag = output<LayoutFloatingState>({ alias: 'floating-drag' })
  readonly floatingDragEnd = output<LayoutFloatingState>({ alias: 'floating-drag-end' })
  readonly floatingResizeStart = output<LayoutFloatingState & { handle: LayoutFloatingResizeHandle }>({
    alias: 'floating-resize-start',
  })
  readonly floatingResize = output<LayoutFloatingState & { handle: LayoutFloatingResizeHandle }>({
    alias: 'floating-resize',
  })
  readonly floatingResizeEnd = output<LayoutFloatingState & { handle: LayoutFloatingResizeHandle }>({
    alias: 'floating-resize-end',
  })
  readonly asideOpenChange = output<LayoutAsideOpenDetail>({ alias: 'aside-open-change' })
  readonly asideResizeStart = output<LayoutAsideResizeDetail>({ alias: 'aside-resize-start' })
  readonly asideResize = output<LayoutAsideResizeDetail>({ alias: 'aside-resize' })
  readonly asideResizeEnd = output<LayoutAsideResizeDetail>({ alias: 'aside-resize-end' })
  readonly leftAsideOpenChange = output<{ open: boolean }>({ alias: 'left-aside-open-change' })
  readonly rightAsideOpenChange = output<{ open: boolean }>({ alias: 'right-aside-open-change' })
  readonly leftAsideResizeStart = output<{ expandedWidth: number }>({ alias: 'left-aside-resize-start' })
  readonly leftAsideResize = output<{ expandedWidth: number }>({ alias: 'left-aside-resize' })
  readonly leftAsideResizeEnd = output<{ expandedWidth: number }>({ alias: 'left-aside-resize-end' })
  readonly rightAsideResizeStart = output<{ expandedWidth: number }>({ alias: 'right-aside-resize-start' })
  readonly rightAsideResize = output<{ expandedWidth: number }>({ alias: 'right-aside-resize' })
  readonly rightAsideResizeEnd = output<{ expandedWidth: number }>({ alias: 'right-aside-resize-end' })
  protected readonly surface = viewChild<ElementRef<HTMLElement>>('surface')
  protected readonly hasLeftAside = signal(true)
  protected readonly hasRightAside = signal(true)
  protected readonly hasHeader = signal(true)
  protected readonly hasFooter = signal(true)
  protected readonly left = signal<AsideState>({ open: true, width: 300 })
  protected readonly right = signal<AsideState>({ open: false, width: 320 })
  protected readonly internalFloating = signal<LayoutFloatingState>({
    placement: 'center',
    offsetX: 24,
    offsetY: 24,
    width: 420,
    height: 560,
  })
  protected readonly interacting = signal(false)
  protected readonly resizeHandles = FLOATING_RESIZE_HANDLES
  private dragState: { startX: number; startY: number; rect: LayoutFloatingRect; lastRect: LayoutFloatingRect } | null =
    null
  private resizeState: {
    handle: LayoutFloatingResizeHandle
    startX: number
    startY: number
    rect: LayoutFloatingRect
    lastRect: LayoutFloatingRect
  } | null = null
  private asideDrag: { side: LayoutSide; startX: number; startWidth: number; lastWidth: number } | null = null
  private defaultFloatingInitialized = false
  private leftAsideInitialized = false
  private rightAsideInitialized = false
  private projectedObserver: MutationObserver | null = null
  private surfaceObserver: ResizeObserver | null = null
  private viewportListener: (() => void) | null = null
  private readonly host = inject(ElementRef<HTMLElement>)
  private readonly viewport = signal({ width: 1024, height: 768 })
  private readonly surfaceWidth = signal(0)
  protected readonly currentFloating = () => this.floatingState() ?? this.internalFloating()
  protected readonly rect = () => {
    const viewport = this.viewport()
    const bounds = resolveViewportBounds(viewport.width, viewport.height)
    return resolveFloatingRect(
      this.currentFloating(),
      bounds,
      resolveFloatingConstraints(bounds, this.floatingOptions()),
    )
  }
  constructor() {
    effect(() => {
      const l = this.leftAside()
      const r = this.rightAside()
      this.left.update((v) => this.resolveAside('left', l, v))
      this.right.update((v) => this.resolveAside('right', r, v))
    })
    effect(() => {
      const value = this.defaultFloatingState()
      if (this.defaultFloatingInitialized || this.floatingState() !== undefined) return
      this.defaultFloatingInitialized = true
      if (value) this.internalFloating.set(value)
    })
    effect(() => {
      if (
        this.rightDrawerFallback() &&
        this.right().open &&
        this.left().open &&
        this.left().options?.mode === 'drawer' &&
        this.left().options?.open === undefined
      ) {
        this.left.update((value) => ({ ...value, open: false }))
      }
    })
  }
  ngAfterViewInit() {
    this.syncProjectedRegions()
    const ownerWindow = this.host.nativeElement.ownerDocument.defaultView
    if (ownerWindow) {
      this.viewport.set({ width: ownerWindow.innerWidth, height: ownerWindow.innerHeight })
      this.viewportListener = () =>
        this.viewport.set({ width: ownerWindow.innerWidth, height: ownerWindow.innerHeight })
      ownerWindow.addEventListener('resize', this.viewportListener)
      const MutationObserverCtor = ownerWindow.MutationObserver
      if (MutationObserverCtor) {
        const observer = new MutationObserverCtor(() => this.syncProjectedRegions())
        this.projectedObserver = observer
        observer.observe(this.host.nativeElement, { childList: true, subtree: true })
      }
      const surface = this.surface()?.nativeElement
      const ResizeObserverCtor = ownerWindow.ResizeObserver
      if (surface && ResizeObserverCtor) {
        const syncSurface = () => this.surfaceWidth.set(surface.clientWidth)
        this.surfaceObserver = new ResizeObserverCtor(syncSurface)
        this.surfaceObserver?.observe(surface)
        syncSurface()
      }
    }
  }
  ngOnDestroy() {
    this.projectedObserver?.disconnect()
    this.projectedObserver = null
    this.surfaceObserver?.disconnect()
    this.surfaceObserver = null
    const ownerWindow = this.host.nativeElement.ownerDocument.defaultView
    if (this.viewportListener) ownerWindow?.removeEventListener('resize', this.viewportListener)
    this.viewportListener = null
    this.clearFloatingGesture()
  }
  private syncProjectedRegions() {
    const host = this.host.nativeElement
    const has = (selector: string) =>
      Array.from(host.querySelectorAll(selector) as NodeListOf<Element>).some((node) => {
        let owner: Element | null = node
        while (owner && owner !== host && owner.tagName.toLowerCase() !== 'tr-layout') owner = owner.parentElement
        return owner === host
      })
    this.hasLeftAside.set(has('[trLayoutLeftAside]'))
    this.hasRightAside.set(has('[trLayoutRightAside]'))
    this.hasHeader.set(has('[trLayoutHeader]'))
    this.hasFooter.set(has('[trLayoutFooter]'))
  }
  isOpen(side: LayoutSide) {
    return side === 'left' ? this.left().open : this.right().open
  }
  toggle(side: LayoutSide) {
    const state = side === 'left' ? this.left() : this.right()
    const open = !state.open
    if (state.options?.open === undefined) (side === 'left' ? this.left : this.right).update((v) => ({ ...v, open }))
    this.asideOpenChange.emit({ side, open })
    if (side === 'left') this.leftAsideOpenChange.emit({ open })
    else this.rightAsideOpenChange.emit({ open })
  }
  rightDrawerFallback() {
    return (
      this.mode() === 'floating' &&
      this.rightAsideDrawerOnOverflow() &&
      this.right().options?.mode !== 'drawer' &&
      this.left().width + this.right().width + 320 > (this.surfaceWidth() || this.viewport().width)
    )
  }
  closeDrawers() {
    if (this.left().options?.mode === 'drawer' && this.left().open) this.toggle('left')
    if ((this.rightDrawerFallback() || this.right().options?.mode === 'drawer') && this.right().open)
      this.toggle('right')
  }
  asideClass(side: LayoutSide) {
    const state = side === 'left' ? this.left() : this.right()
    const mode = side === 'right' && this.rightDrawerFallback() ? 'drawer' : (state.options?.mode ?? 'dock')
    const rail = mode === 'dock' && !state.open && (state.options?.collapsedWidth ?? 0) > 0
    return `tr-layout__aside--${side} tr-layout__aside--effect-${state.options?.collapseEffect ?? 'overlay'} ${mode === 'dock' ? 'tr-layout__aside--dock' : 'tr-layout__aside--drawer'} ${state.open ? 'tr-layout__aside--expanded' : ''} ${rail ? 'tr-layout__aside--rail' : ''} ${!state.open && !rail ? 'tr-layout__aside--hidden' : ''}`
  }
  resizeClass(handle: LayoutFloatingResizeHandle) {
    const direction = ['n', 's'].includes(handle)
      ? 'ns'
      : ['e', 'w'].includes(handle)
        ? 'ew'
        : ['ne', 'sw'].includes(handle)
          ? 'nesw'
          : 'nwse'
    return `tr-layout__floating-resize-trigger--${handle} tr-layout__floating-resize-trigger--${direction}`
  }
  private resolveAside(side: LayoutSide, options: LayoutAsideOptions | undefined, current: AsideState): AsideState {
    const d = DEFAULTS[side]
    const min = Math.max(0, options?.minExpandedWidth ?? d.minWidth)
    const max = Math.max(min, options?.maxExpandedWidth ?? d.maxWidth)
    const initialized = side === 'left' ? this.leftAsideInitialized : this.rightAsideInitialized
    const open = options?.open ?? (initialized ? current.open : (options?.defaultOpen ?? d.open))
    const width =
      options?.expandedWidth ?? (initialized ? current.width : (options?.defaultExpandedWidth ?? d.expandedWidth))
    if (side === 'left') this.leftAsideInitialized = true
    else this.rightAsideInitialized = true
    return { options, open, width: Math.min(max, Math.max(min, width)) }
  }
  private emitWidth(side: LayoutSide, width: number, phase: 'start' | 'progress' | 'end') {
    const detail = { side, expandedWidth: width }
    if (phase === 'start') this.asideResizeStart.emit(detail)
    if (phase === 'progress') this.asideResize.emit(detail)
    if (phase === 'end') this.asideResizeEnd.emit(detail)
    const v = { expandedWidth: width }
    if (side === 'left') {
      if (phase === 'start') this.leftAsideResizeStart.emit(v)
      if (phase === 'progress') this.leftAsideResize.emit(v)
      if (phase === 'end') this.leftAsideResizeEnd.emit(v)
    } else {
      if (phase === 'start') this.rightAsideResizeStart.emit(v)
      if (phase === 'progress') this.rightAsideResize.emit(v)
      if (phase === 'end') this.rightAsideResizeEnd.emit(v)
    }
  }
  dragStart(event: PointerEvent) {
    ;(event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId)
    const rect = this.rect()
    this.dragState = { startX: event.clientX, startY: event.clientY, rect, lastRect: rect }
    this.interacting.set(true)
    this.floatingDragStart.emit(
      resolveFloatingStateFromRect(rect, resolveViewportBounds(this.viewport().width, this.viewport().height), {
        ...this.currentFloating(),
        ...this.floatingOptions(),
      }),
    )
  }
  resizeStart(event: PointerEvent, handle: LayoutFloatingResizeHandle) {
    ;(event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId)
    const rect = this.rect()
    this.resizeState = { handle, startX: event.clientX, startY: event.clientY, rect, lastRect: rect }
    this.interacting.set(true)
    this.floatingResizeStart.emit({
      ...resolveFloatingStateFromRect(rect, resolveViewportBounds(this.viewport().width, this.viewport().height), {
        ...this.currentFloating(),
        ...this.floatingOptions(),
      }),
      handle,
    })
  }
  asideResizePointerDown(event: PointerEvent, side: LayoutSide) {
    ;(event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId)
    const state = side === 'left' ? this.left() : this.right()
    this.asideDrag = { side, startX: event.clientX, startWidth: state.width, lastWidth: state.width }
    this.interacting.set(true)
    this.emitWidth(side, state.width, 'start')
  }
  pointerMove(event: PointerEvent) {
    if (event.buttons === 0 && (this.dragState || this.resizeState || this.asideDrag)) {
      this.clearFloatingGesture()
      return
    }
    const bounds = resolveViewportBounds(this.viewport().width, this.viewport().height)
    const constraints = resolveFloatingConstraints(bounds, this.floatingOptions())
    if (this.asideDrag) {
      const state = this.asideDrag.side === 'left' ? this.left() : this.right()
      const min = state.options?.minExpandedWidth ?? DEFAULTS[this.asideDrag.side].minWidth
      const max = Math.max(min, state.options?.maxExpandedWidth ?? DEFAULTS[this.asideDrag.side].maxWidth)
      const delta = event.clientX - this.asideDrag.startX
      const width = Math.min(
        max,
        Math.max(min, this.asideDrag.startWidth + (this.asideDrag.side === 'left' ? delta : -delta)),
      )
      const controlled = state.options?.expandedWidth !== undefined
      if (!controlled)
        (this.asideDrag.side === 'left' ? this.left : this.right).update((value) => ({ ...value, width }))
      this.asideDrag.lastWidth = width
      this.emitWidth(this.asideDrag.side, width, 'progress')
    } else if (this.dragState) {
      const next = clampFloatingRect(
        {
          ...this.dragState.rect,
          x: this.dragState.rect.x + event.clientX - this.dragState.startX,
          y: this.dragState.rect.y + event.clientY - this.dragState.startY,
        },
        bounds,
        constraints,
      )
      this.dragState.lastRect = next
      this.setFloating(next)
      this.floatingDrag.emit(
        resolveFloatingStateFromRect(next, bounds, { ...this.currentFloating(), ...this.floatingOptions() }),
      )
    } else if (this.resizeState) {
      const raw = resizeFloatingRect(
        this.resizeState.rect,
        this.resizeState.handle,
        event.clientX - this.resizeState.startX,
        event.clientY - this.resizeState.startY,
      )
      const next = clampFloatingRectByHandle(raw, this.resizeState.handle, bounds, constraints)
      this.resizeState.lastRect = next
      this.setFloating(next)
      this.floatingResize.emit({
        ...resolveFloatingStateFromRect(next, bounds, { ...this.currentFloating(), ...this.floatingOptions() }),
        handle: this.resizeState.handle,
      })
    }
  }
  pointerEnd() {
    if (this.asideDrag) {
      this.emitWidth(this.asideDrag.side, this.asideDrag.lastWidth, 'end')
      this.asideDrag = null
    }
    if (this.dragState) {
      this.floatingDragEnd.emit(
        resolveFloatingStateFromRect(
          this.dragState.lastRect,
          resolveViewportBounds(this.viewport().width, this.viewport().height),
          { ...this.currentFloating(), ...this.floatingOptions() },
        ),
      )
      this.dragState = null
    }
    if (this.resizeState) {
      this.floatingResizeEnd.emit({
        ...resolveFloatingStateFromRect(
          this.resizeState.lastRect,
          resolveViewportBounds(this.viewport().width, this.viewport().height),
          { ...this.currentFloating(), ...this.floatingOptions() },
        ),
        handle: this.resizeState.handle,
      })
      this.resizeState = null
    }
    this.interacting.set(false)
  }
  private clearFloatingGesture() {
    this.dragState = null
    this.resizeState = null
    this.asideDrag = null
    this.interacting.set(false)
  }
  private setFloating(rect: LayoutFloatingRect) {
    const next = resolveFloatingStateFromRect(
      rect,
      resolveViewportBounds(this.viewport().width, this.viewport().height),
      { ...this.currentFloating(), ...this.floatingOptions() },
    )
    if (this.floatingState() === undefined) this.internalFloating.set(next)
    this.floatingStateChange.emit(next)
  }
}
