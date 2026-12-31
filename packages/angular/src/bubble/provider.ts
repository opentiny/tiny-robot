import {
  ChangeDetectionStrategy,
  Component,
  Directive,
  EmbeddedViewRef,
  inject,
  InjectionToken,
  Injector,
  input,
  computed,
  ViewContainerRef,
  type OnChanges,
  type Signal,
} from '@angular/core'
import {
  createBasicBubbleRendererMatches,
  orderBubbleRendererMatches,
  type BubbleBoxRendererMatch,
  type BubbleContentRendererMatch,
  type BubbleBoxAttributesConfig,
  type BubbleContentAttributesConfig,
} from '@opentiny/tiny-robot-core/bubble'
import {
  BubbleRenderers,
  type BubbleBoxRenderer,
  type BubbleContentRenderer,
  type BubbleErrorRenderer,
  type BubbleBody,
} from './types'

export const defaults = createBasicBubbleRendererMatches<BubbleBoxRenderer, BubbleContentRenderer>(BubbleRenderers)
export const bubbleStore = new InjectionToken<Signal<Record<string, unknown>>>('Bubble store')

@Component({
  selector: 'tr-bubble-provider',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display:contents' },
  template: '<ng-content />',
})
export class TrBubbleProviderComponent {
  readonly store = input<Record<string, unknown>>()
  readonly boxRendererMatches = input<BubbleBoxRendererMatch<BubbleBoxRenderer>[]>()
  readonly contentRendererMatches = input<BubbleContentRendererMatch<BubbleContentRenderer>[]>()
  readonly boxAttributes = input<BubbleBoxAttributesConfig>()
  readonly contentAttributes = input<BubbleContentAttributesConfig>()
  readonly fallbackBoxRenderer = input<BubbleBoxRenderer>()
  readonly fallbackContentRenderer = input<BubbleContentRenderer>()
  readonly errorRenderer = input<BubbleErrorRenderer | null>()

  private readonly parent = inject(TrBubbleProviderComponent, { skipSelf: true, optional: true })
  readonly sharedStore: Signal<Record<string, unknown>> =
    this.parent?.sharedStore ?? inject(bubbleStore, { optional: true }) ?? computed(() => this.store() ?? {})
  readonly outletInjector = createBubbleOutletInjector(this, this.sharedStore)
  readonly box = computed(() => orderBubbleRendererMatches(this.boxRendererMatches(), defaults.box))
  readonly content = computed(() => orderBubbleRendererMatches(this.contentRendererMatches(), defaults.content))
}

// Templates inherit configuration and storage at the insertion point, even
// when a bare Bubble or BubbleList owns the store without a Provider.
export function createBubbleOutletInjector(
  provider: TrBubbleProviderComponent | null,
  store: Signal<Record<string, unknown>>,
) {
  return Injector.create({
    providers: [
      { provide: TrBubbleProviderComponent, useValue: provider },
      { provide: bubbleStore, useValue: store },
    ],
  })
}

// Pass the scope at the actual insertion point into the deferred body.
@Directive({ selector: 'ng-container[trBubbleBody]' })
export class TrBubbleBodyDirective implements OnChanges {
  readonly trBubbleBody = input.required<BubbleBody>()
  private readonly scope = inject(TrBubbleProviderComponent, { optional: true })
  private readonly container = inject(ViewContainerRef)
  private current?: BubbleBody['template']
  private view?: EmbeddedViewRef<BubbleBody['context']>

  ngOnChanges() {
    const { template, context } = this.trBubbleBody()
    const next = { ...context, scope: this.scope }
    if (this.current !== template || !this.view) {
      this.container.clear()
      this.view = this.container.createEmbeddedView(template, next)
      this.current = template
    } else {
      Object.assign(this.view.context, next)
    }
  }
}
