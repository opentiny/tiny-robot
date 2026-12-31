import {
  afterNextRender,
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  computed,
  contentChild,
  DestroyRef,
  Directive,
  ElementRef,
  inject,
  Injector,
  input,
  output,
  signal,
  TemplateRef,
  viewChild,
} from '@angular/core'
import {
  getBubbleMessageGroups,
  reconcileBubbleMessageGroups,
  type BubbleGroupHistory,
  type BubbleContentResolver,
  type BubbleGroupStrategy,
  type IndexedBubbleEvent,
  type BubbleStateChange,
} from '@opentiny/tiny-robot-core/bubble'
import { bindCopyCleanup, createAutoScrollController } from '@opentiny/tiny-robot-core/dom'
import { bubbleStore, createBubbleOutletInjector, TrBubbleProviderComponent } from './provider'
import { BubbleView, type ViewOptions } from './bubble-view'
import {
  TrBubblePrefixDirective,
  TrBubbleAfterDirective,
  TrBubbleSuffixDirective,
  TrBubbleContentFooterDirective,
} from './templates'
import type { BubbleMessage, BubbleRoleConfig, BubbleBoxRenderer, BubbleContentRenderer } from './types'

@Directive()
abstract class BubbleInputs {
  readonly contentRenderMode = input<'single' | 'split'>('single')
  readonly contentResolver = input<BubbleContentResolver<BubbleMessage>>()
  readonly bubbleEvent = output<IndexedBubbleEvent>()
  readonly stateChange = output<BubbleStateChange>()
  private readonly prefix = contentChild(TrBubblePrefixDirective, { descendants: false })
  private readonly suffix = contentChild(TrBubbleSuffixDirective, { descendants: false })
  private readonly after = contentChild(TrBubbleAfterDirective, { descendants: false })
  private readonly footer = contentChild(TrBubbleContentFooterDirective, { descendants: false })
  private readonly provider = inject(TrBubbleProviderComponent, { optional: true })
  private readonly store = this.provider?.sharedStore ?? inject(bubbleStore, { optional: true }) ?? signal({})
  private readonly outletInjector = this.provider?.outletInjector ?? createBubbleOutletInjector(null, this.store)
  protected readonly options = computed<ViewOptions>(() => ({
    mode: this.contentRenderMode(),
    resolver: this.contentResolver(),
    prefix: this.prefix()?.template,
    suffix: this.suffix()?.template,
    after: this.after()?.template,
    footer: this.footer()?.template,
    store: this.store(),
    outletInjector: this.outletInjector,
    onEvent: (event) => this.bubbleEvent.emit(event),
    onChange: (change) => this.stateChange.emit(change),
  }))
  protected readonly host = inject<ElementRef<HTMLElement>>(ElementRef)
  constructor() {
    const destroy = inject(DestroyRef)
    afterNextRender(() => destroy.onDestroy(bindCopyCleanup(this.host.nativeElement)))
  }
}

@Component({
  selector: 'tr-bubble',
  imports: [BubbleView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display:contents' },
  template: '<div trBubbleView [group]="group()" [config]="config()" [options]="options()"></div>',
})
export class TrBubbleComponent extends BubbleInputs {
  readonly message = input.required<BubbleMessage>()
  readonly placement = input<'start' | 'end'>('start')
  readonly shape = input<'rounded' | 'corner' | 'none'>('corner')
  readonly avatar = input<TemplateRef<unknown>>()
  readonly hidden = input(false)
  readonly fallbackBoxRenderer = input<BubbleBoxRenderer>()
  readonly fallbackContentRenderer = input<BubbleContentRenderer>()
  protected readonly group = computed(() => ({
    role: this.message().role ?? '',
    messages: [this.message()],
    messageIndexes: [0],
  }))
  protected readonly config = computed<BubbleRoleConfig>(() => ({
    avatar: this.avatar(),
    shape: this.shape(),
    placement: this.placement(),
    hidden: this.hidden(),
    fallbackBoxRenderer: this.fallbackBoxRenderer(),
    fallbackContentRenderer: this.fallbackContentRenderer(),
  }))
}

@Component({
  selector: 'tr-bubble-list',
  imports: [BubbleView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'tr-bubble-list' },
  template: `<div #body class="tr-bubble-list__content">
    @for (entry of result().groups; track entry.key) {
      <div trBubbleView [group]="entry.group" [config]="roleConfigs()?.[entry.group.role]" [options]="options()"></div>
    }
  </div>`,
})
export class TrBubbleListComponent extends BubbleInputs {
  readonly messages = input.required<BubbleMessage[]>()
  readonly groupStrategy = input<BubbleGroupStrategy<BubbleMessage>>('divider')
  readonly dividerRole = input('user')
  readonly fallbackRole = input('assistant')
  readonly roleConfigs = input<Record<string, BubbleRoleConfig>>()
  readonly autoScroll = input(false)
  private history?: BubbleGroupHistory
  private readonly body = viewChild<ElementRef<HTMLElement>>('body')
  private readonly injector = inject(Injector)
  private readonly controller = createAutoScrollController({
    enabled: false,
    afterRender: () =>
      new Promise<void>((resolve) => {
        afterNextRender(() => resolve(), { injector: this.injector })
      }),
  })
  protected readonly result = computed(() => {
    const groups = getBubbleMessageGroups(
      this.messages(),
      this.groupStrategy(),
      this.dividerRole(),
      this.roleConfigs(),
      this.fallbackRole(),
    )
    return reconcileBubbleMessageGroups(
      groups.map((group) => (group.role ? group : { ...group, role: this.fallbackRole() })),
      this.history,
    )
  })
  constructor() {
    super()
    inject(DestroyRef).onDestroy(() => this.controller.destroy())
    let mounted = false
    let previous: string | undefined
    afterRenderEffect(() => {
      this.history = this.result().history
      const last = this.messages().at(-1)?.role
      const enabled = this.autoScroll()
      this.controller.setEnabled(enabled)
      this.bindElements()
      if (mounted && enabled && last === 'user' && previous !== last) void this.scrollToBottom('smooth')
      mounted = true
      previous = last
    })
  }
  private bindElements() {
    this.controller.setElements(this.host.nativeElement, this.body()?.nativeElement)
  }
  scrollToBottom(behavior?: ScrollBehavior) {
    // A parent's ngAfterViewInit runs before the first afterRenderEffect.
    this.bindElements()
    return this.controller.scrollToBottom(behavior)
  }
}
