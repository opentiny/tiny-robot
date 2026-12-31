import { Directive, ElementRef, Renderer2, computed, effect, inject, input, signal } from '@angular/core'
import { firstBubbleLoadingIndex, type BubbleAttributes } from '@opentiny/tiny-robot-core/bubble'

export function createLoadingGroup() {
  const indexes = new Set<number>()
  const first = signal(Infinity)
  return {
    first,
    register(index: number) {
      indexes.add(index)
      first.set(firstBubbleLoadingIndex(indexes))
      return () => {
        indexes.delete(index)
        first.set(firstBubbleLoadingIndex(indexes))
      }
    },
  }
}

@Directive({ selector: 'ng-container[trBubbleLoading]', exportAs: 'trBubbleLoading' })
export class LoadingMatch {
  readonly trBubbleLoading = input<ReturnType<typeof createLoadingGroup>>()
  readonly index = input.required<number>()
  readonly visible = computed(() => !this.trBubbleLoading() || this.trBubbleLoading()?.first() === this.index())
  constructor() {
    effect((cleanup) => {
      const group = this.trBubbleLoading()
      if (group) cleanup(group.register(this.index()))
    })
  }
}

@Directive({
  selector: 'img[trBubbleImage]',
  host: {
    '[src]': 'trBubbleImage()',
    '[class.loading]': 'pending()',
    '(load)': 'finish()',
    '(error)': 'finish()',
  },
})
export class BubbleImage {
  readonly trBubbleImage = input<string>()
  private readonly loaded = signal<string | undefined>(undefined)
  readonly pending = computed(() => this.loaded() !== this.trBubbleImage())
  finish() {
    this.loaded.set(this.trBubbleImage())
  }
}

// Forward presentation data, never arbitrary properties or event handlers.
@Directive({
  selector: '[trBubbleAttributes]',
  host: {
    '[class]': "trBubbleAttributes()?.['className'] ?? trBubbleAttributes()?.['class']",
    '[style]': "trBubbleAttributes()?.['style']",
  },
})
export class BubbleAttributesDirective {
  readonly trBubbleAttributes = input<BubbleAttributes>()
  private readonly element = inject(ElementRef).nativeElement
  private readonly renderer = inject(Renderer2)
  constructor() {
    effect((cleanup) => {
      const attrs = this.trBubbleAttributes() ?? {}
      const names: string[] = []
      for (const [key, value] of Object.entries(attrs)) {
        if (
          value == null ||
          !/^(?:id|title|(?:data|aria)-[\w.-]+)$/.test(key) ||
          ['data-role', 'data-shape', 'data-type', 'data-placement', 'data-box-type'].includes(key)
        )
          continue
        this.renderer.setAttribute(this.element, key, String(value))
        names.push(key)
      }
      cleanup(() => {
        for (const name of names) this.renderer.removeAttribute(this.element, name)
      })
    })
  }
}
