import { ChangeDetectionStrategy, Component, effect, ElementRef, input, signal, viewChild } from '@angular/core'

interface Metrics {
  clientHeight: number
  scrollHeight: number
  scrollTop: number
  trackHeight: number
  thumbHeight: number
  thumbOffset: number
  scrollable: boolean
}

const proxyScrollbarTargetOwners = new WeakMap<HTMLElement, number>()

function acquireProxyScrollbarTarget(target: HTMLElement) {
  proxyScrollbarTargetOwners.set(target, (proxyScrollbarTargetOwners.get(target) ?? 0) + 1)
  target.classList.add('tr-layout-proxy-scrollbar-target')
}

function releaseProxyScrollbarTarget(target: HTMLElement) {
  const owners = (proxyScrollbarTargetOwners.get(target) ?? 1) - 1
  if (owners <= 0) {
    proxyScrollbarTargetOwners.delete(target)
    target.classList.remove('tr-layout-proxy-scrollbar-target')
  } else {
    proxyScrollbarTargetOwners.set(target, owners)
  }
}

@Component({
  selector: 'tr-layout-proxy-scrollbar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
  template: `<div
    #track
    class="tr-layout-proxy-scrollbar"
    [class.tr-layout-proxy-scrollbar--visible]="metrics().scrollable && hover()"
    [class.tr-layout-proxy-scrollbar--dragging-thumb]="dragging()"
    data-tr-layout-scrollbar
    aria-hidden="true"
    (mouseenter)="hover.set(true)"
    (mouseleave)="hover.set(false)"
  >
    @if (metrics().scrollable) {
      <div
        class="tr-layout-proxy-scrollbar__thumb"
        data-tr-layout-scrollbar-thumb
        [style.height.px]="metrics().thumbHeight"
        [style.transform]="'translateY(' + metrics().thumbOffset + 'px)'"
        (pointerdown)="start($event)"
      ></div>
    }
  </div>`,
})
export class TrLayoutProxyScrollbarComponent {
  readonly scrollTarget = input<HTMLElement | null>()
  protected readonly metrics = signal<Metrics>({
    clientHeight: 0,
    scrollHeight: 0,
    scrollTop: 0,
    trackHeight: 0,
    thumbHeight: 0,
    thumbOffset: 0,
    scrollable: false,
  })
  protected readonly hover = signal(false)
  protected readonly dragging = signal(false)
  private readonly track = viewChild<ElementRef<HTMLElement>>('track')
  private drag: { startY: number; startScrollTop: number } | null = null
  private cancelDrag: (() => void) | null = null
  private previousBodyStyles: {
    document: Document
    cursor: string
    cursorPriority: string
    userSelect: string
    userSelectPriority: string
  } | null = null
  constructor() {
    effect((onCleanup) => {
      const target = this.scrollTarget()
      if (!target) {
        this.metrics.set({
          clientHeight: 0,
          scrollHeight: 0,
          scrollTop: 0,
          trackHeight: 0,
          thumbHeight: 0,
          thumbOffset: 0,
          scrollable: false,
        })
        this.hover.set(false)
        this.cancelDrag?.()
        this.cancelDrag = null
        this.drag = null
        this.dragging.set(false)
        return
      }
      const sync = () => this.sync(target)
      const enter = () => this.hover.set(true)
      const leave = () => this.hover.set(false)
      acquireProxyScrollbarTarget(target)
      target.addEventListener('scroll', sync)
      target.addEventListener('mouseenter', enter)
      target.addEventListener('mouseleave', leave)
      const ownerWindow = target.ownerDocument.defaultView
      const ResizeObserverCtor = ownerWindow?.ResizeObserver
      const observer = ResizeObserverCtor ? new ResizeObserverCtor(sync) : null
      observer?.observe(target)
      const MutationObserverCtor = ownerWindow?.MutationObserver
      const mutation = MutationObserverCtor ? new MutationObserverCtor(sync) : null
      mutation?.observe(target, { childList: true, subtree: true })
      sync()
      onCleanup(() => {
        target.removeEventListener('scroll', sync)
        target.removeEventListener('mouseenter', enter)
        target.removeEventListener('mouseleave', leave)
        this.cancelDrag?.()
        this.cancelDrag = null
        observer?.disconnect()
        mutation?.disconnect()
        this.drag = null
        this.dragging.set(false)
        releaseProxyScrollbarTarget(target)
      })
    })
  }
  private sync(target: HTMLElement) {
    const trackHeight = this.track()?.nativeElement.clientHeight || target.clientHeight
    const range = target.scrollHeight - target.clientHeight
    if (range <= 1) {
      this.metrics.set({
        clientHeight: target.clientHeight,
        scrollHeight: target.scrollHeight,
        scrollTop: target.scrollTop,
        trackHeight,
        thumbHeight: trackHeight,
        thumbOffset: 0,
        scrollable: false,
      })
      return
    }
    const thumbHeight = Math.min(trackHeight, Math.max(36, (target.clientHeight / target.scrollHeight) * trackHeight))
    this.metrics.set({
      clientHeight: target.clientHeight,
      scrollHeight: target.scrollHeight,
      scrollTop: target.scrollTop,
      trackHeight,
      thumbHeight,
      thumbOffset: (target.scrollTop / range) * (trackHeight - thumbHeight),
      scrollable: true,
    })
  }
  start(event: PointerEvent) {
    const target = this.scrollTarget()
    if (!target) return
    event.preventDefault()
    ;(event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId)
    const ownerDocument = target.ownerDocument
    const ownerWindow = ownerDocument.defaultView
    const body = ownerDocument.body
    this.previousBodyStyles = {
      document: ownerDocument,
      cursor: body.style.cursor,
      cursorPriority: body.style.getPropertyPriority('cursor'),
      userSelect: body.style.userSelect,
      userSelectPriority: body.style.getPropertyPriority('user-select'),
    }
    this.drag = { startY: event.clientY, startScrollTop: target.scrollTop }
    this.dragging.set(true)
    body.style.setProperty('cursor', 'grabbing')
    body.style.setProperty('user-select', 'none')
    const move = (moveEvent: PointerEvent) => {
      if (!this.drag) return
      const m = this.metrics()
      const range = m.scrollHeight - m.clientHeight
      const travel = m.trackHeight - m.thumbHeight
      target.scrollTop =
        this.drag.startScrollTop + (moveEvent.clientY - this.drag.startY) * (travel > 0 ? range / travel : 0)
      this.sync(target)
    }
    const end = () => {
      this.drag = null
      this.cancelDrag = null
      this.dragging.set(false)
      const previous = this.previousBodyStyles
      if (previous?.document === ownerDocument) {
        if (previous.cursor) body.style.setProperty('cursor', previous.cursor, previous.cursorPriority)
        else body.style.removeProperty('cursor')
        if (previous.userSelect) body.style.setProperty('user-select', previous.userSelect, previous.userSelectPriority)
        else body.style.removeProperty('user-select')
      }
      this.previousBodyStyles = null
      ownerWindow?.removeEventListener('pointermove', move)
      ownerWindow?.removeEventListener('pointerup', end)
      ownerWindow?.removeEventListener('pointercancel', end)
    }
    this.cancelDrag = end
    ownerWindow?.addEventListener('pointermove', move)
    ownerWindow?.addEventListener('pointerup', end)
    ownerWindow?.addEventListener('pointercancel', end)
  }
}
