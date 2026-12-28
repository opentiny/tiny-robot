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
  constructor() {
    effect((onCleanup) => {
      const target = this.scrollTarget()
      if (!target) {
        this.metrics.update((v) => ({ ...v, scrollable: false }))
        this.cancelDrag?.()
        return
      }
      const sync = () => this.sync(target)
      const enter = () => this.hover.set(true)
      const leave = () => this.hover.set(false)
      target.classList.add('tr-layout-proxy-scrollbar-target')
      target.addEventListener('scroll', sync)
      target.addEventListener('mouseenter', enter)
      target.addEventListener('mouseleave', leave)
      const observer = new ResizeObserver(sync)
      observer.observe(target)
      const mutation = new MutationObserver(sync)
      mutation.observe(target, { childList: true, subtree: true })
      sync()
      onCleanup(() => {
        target.removeEventListener('scroll', sync)
        target.removeEventListener('mouseenter', enter)
        target.removeEventListener('mouseleave', leave)
        this.cancelDrag?.()
        this.cancelDrag = null
        observer.disconnect()
        mutation.disconnect()
        this.drag = null
        this.dragging.set(false)
        target.classList.remove('tr-layout-proxy-scrollbar-target')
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
    const thumbHeight = Math.max(36, Math.min(trackHeight, (target.clientHeight / target.scrollHeight) * trackHeight))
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
    this.drag = { startY: event.clientY, startScrollTop: target.scrollTop }
    this.dragging.set(true)
    document.body.style.cursor = 'grabbing'
    document.body.style.userSelect = 'none'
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
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
    }
    this.cancelDrag = end
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
  }
}
