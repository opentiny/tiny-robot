import { NgTemplateOutlet } from '@angular/common'
import {
  afterNextRender,
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  computed,
  contentChild,
  DestroyRef,
  ElementRef,
  inject,
  Injector,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core'
import {
  createAnchorStore,
  type AnchorExpandTrigger,
  type AnchorHighlightSegment,
  type AnchorItem,
  type AnchorPlacement,
  type AnchorSearchOptions,
} from '@opentiny/tiny-robot-core/anchor'
import { connectAnchor, type AnchorViewState } from '@opentiny/tiny-robot-core/dom'
import {
  TrAnchorEmptyDirective,
  TrAnchorItemDirective,
  TrAnchorMarkerDirective,
  TrAnchorSearchDirective,
} from './anchor-templates'

@Component({
  selector: 'tr-anchor',
  imports: [NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
  templateUrl: './anchor.component.html',
})
export class TrAnchorComponent {
  readonly items = input.required<AnchorItem[]>()
  readonly scrollContainer = input<HTMLElement | null>()
  readonly activeId = input<string>()
  readonly activeOffset = input<number>()
  readonly expanded = input<boolean>()
  readonly searchQuery = input<string>()
  readonly placement = input<AnchorPlacement>('right')
  readonly expandTrigger = input<AnchorExpandTrigger>('hover')
  readonly hoverExpandDelay = input<number>()
  readonly searchOptions = input<AnchorSearchOptions>()
  readonly tooltipDelay = input<number>()
  readonly targetFeedbackClass = input<string>()
  readonly targetFeedbackDuration = input<number>()
  readonly emptyText = input('No matching items')

  readonly activeIdChange = output<string | undefined>()
  readonly expandedChange = output<boolean>()
  readonly searchQueryChange = output<string>()
  readonly selected = output<AnchorItem>()

  protected readonly itemTemplate = contentChild(TrAnchorItemDirective)
  protected readonly markerTemplate = contentChild(TrAnchorMarkerDirective)
  protected readonly searchTemplate = contentChild(TrAnchorSearchDirective)
  protected readonly emptyTemplate = contentChild(TrAnchorEmptyDirective)

  private readonly injector = inject(Injector)
  private readonly host = viewChild<ElementRef<HTMLElement>>('host')
  private readonly overlay = viewChild<ElementRef<HTMLElement>>('overlay')
  private readonly nav = viewChild<ElementRef<HTMLElement>>('nav')
  private readonly store = createAnchorStore({ items: [] })
  private readonly internal = signal(this.store.getInternalSnapshot())
  private readonly config = computed(() => ({
    items: this.items(),
    activeId: this.activeId(),
    expanded: this.expanded(),
    searchQuery: this.searchQuery(),
    searchOptions: this.searchOptions(),
    expandTrigger: this.expandTrigger(),
    onActiveIdChange: (id: string | undefined) => this.activeIdChange.emit(id),
    onExpandedChange: (expanded: boolean) => this.expandedChange.emit(expanded),
    onSearchQueryChange: (query: string) => this.searchQueryChange.emit(query),
  }))
  private controller?: ReturnType<typeof connectAnchor>
  protected readonly snapshot = computed(() => {
    this.internal()
    return this.store.deriveSnapshot(this.config())
  })
  protected readonly view = signal<AnchorViewState>({})
  protected readonly setSearchQuery = this.store.setSearchQuery

  constructor() {
    inject(DestroyRef).onDestroy(this.store.subscribe(() => this.internal.set(this.store.getInternalSnapshot())))
    afterRenderEffect({
      write: (cleanup) => {
        const host = this.host()?.nativeElement
        const overlay = this.overlay()?.nativeElement
        const nav = this.nav()?.nativeElement
        if (!host || !overlay || !nav) {
          this.view.set({})
          return
        }
        const controller = connectAnchor(host, overlay, nav, this.store, {
          onSelect: (item) => this.selected.emit(item),
          onViewChange: (state) => this.view.set(state),
        })
        this.controller = controller
        cleanup(() => {
          controller.destroy()
          this.controller = undefined
        })
      },
    })
    afterRenderEffect(() => {
      const config = this.config()
      const snapshot = this.snapshot()
      this.store.syncConfig(config, { silentConfigOnly: true })
      this.controller?.update(
        {
          ...config,
          placement: this.placement(),
          scrollContainer: this.scrollContainer(),
          activeOffset: this.activeOffset(),
          hoverExpandDelay: this.hoverExpandDelay(),
          tooltipDelay: this.tooltipDelay(),
          targetFeedbackClass: this.targetFeedbackClass(),
          targetFeedbackDuration: this.targetFeedbackDuration(),
        },
        snapshot,
      )
    })
  }

  protected toRenderSegments(segments: readonly Readonly<AnchorHighlightSegment>[]) {
    return segments.map((segment) => ({ ...segment }))
  }

  protected handleSearch(event: Event) {
    const input = event.target as HTMLInputElement
    this.setSearchQuery(input.value)
    if (!(event as InputEvent).isComposing) this.reconcileSearch(input)
  }

  protected reconcileSearch(input: HTMLInputElement) {
    if (this.searchQuery() === undefined) return
    // The host may accept the edit during the next change detection pass.
    afterNextRender(
      {
        write: () => {
          const query = this.searchQuery()
          if (query !== undefined && input.value !== query) input.value = query
        },
      },
      { injector: this.injector },
    )
  }
}
