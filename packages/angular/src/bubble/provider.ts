import {
  ChangeDetectionStrategy,
  Component,
  Directive,
  EmbeddedViewRef,
  inject,
  Injector,
  input,
  computed,
  ViewContainerRef,
  type OnChanges,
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

  readonly outletInjector = createBubbleOutletInjector(this)
  private readonly parent = inject(TrBubbleProviderComponent, { skipSelf: true, optional: true })
  readonly sharedStore = computed((): Record<string, unknown> => this.parent?.sharedStore() ?? this.store() ?? {})
  readonly box = computed(() => orderBubbleRendererMatches(this.boxRendererMatches(), defaults.box))
  readonly content = computed(() => orderBubbleRendererMatches(this.contentRendererMatches(), defaults.content))
}

// A TemplateRef can be declared outside the active Provider. Override only
// this token so application services still resolve at the declaration site.
export function createBubbleOutletInjector(provider: TrBubbleProviderComponent | null) {
  return Injector.create({ providers: [{ provide: TrBubbleProviderComponent, useValue: provider }] })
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
