import { ChangeDetectionStrategy, Component, signal } from '@angular/core'
import {
  TrAnchorComponent,
  TrAnchorEmptyDirective,
  TrAnchorItemDirective,
  TrAnchorMarkerDirective,
  TrAnchorSearchDirective,
} from '@opentiny/tiny-robot-angular'

@Component({
  selector: 'demo-anchor-scenario',
  imports: [
    TrAnchorComponent,
    TrAnchorEmptyDirective,
    TrAnchorItemDirective,
    TrAnchorMarkerDirective,
    TrAnchorSearchDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section aria-label="Anchor sample">
      <button (click)="expanded.set(!expanded())">Toggle directory</button>
      <button (click)="locked.set(!locked())">Toggle controlled values</button>
      <button data-testid="anchor-unmount" (click)="mounted.set(false)">Unmount directory</button>
      <output data-testid="anchor-selection">{{ selection().join(',') }}</output>
      <output data-testid="anchor-query-request">{{ attempted() }}</output>
      <div style="position: relative; height: 250px; max-width: 560px">
        <div #container data-testid="anchor-content" style="height: 100%; overflow: auto">
          @for (item of items; track item.id) {
            <section [attr.data-anchor-id]="item.id" style="height: 250px">
              <h2>{{ item.label }}</h2>
            </section>
          }
        </div>
        @if (mounted()) {
          <tr-anchor
            [items]="items"
            [scrollContainer]="container"
            [expandTrigger]="auto ? 'hover' : 'manual'"
            [expanded]="expanded()"
            [activeId]="locked() ? 'overview' : undefined"
            [searchQuery]="locked() ? '' : undefined"
            [searchOptions]="options"
            targetFeedbackClass="anchor-sample-feedback"
            [targetFeedbackDuration]="30000"
            (searchQueryChange)="attempted.set($event)"
            (selected)="recordSelection($event.id)"
          >
            <ng-template trAnchorItem let-item="item" let-active="active" let-segments="segments">
              <span [attr.data-testid]="'anchor-row-' + item.id" [attr.data-active]="active">
                @for (segment of segments; track $index) {
                  @if (segment.highlighted) {
                    <mark>{{ segment.text }}</mark>
                  } @else {
                    {{ segment.text }}
                  }
                }
              </span>
            </ng-template>
            <ng-template trAnchorMarker let-item="item">
              <span [attr.data-testid]="'anchor-marker-' + item.id">•</span>
            </ng-template>
            <ng-template
              trAnchorSearch
              let-query="searchQuery"
              let-setQuery="setSearchQuery"
              let-options="searchOptions"
            >
              <input
                #search
                type="search"
                [attr.aria-label]="options.placeholder"
                [value]="query"
                (input)="setQuery(search.value); locked() && (search.value = query)"
              />
            </ng-template>
            <ng-template trAnchorEmpty>No sections found</ng-template>
          </tr-anchor>
        }
      </div>
    </section>
  `,
})
export class AnchorScenarioComponent {
  protected readonly items = [
    { id: 'overview', label: 'Overview' },
    { id: 'details', label: 'Details' },
    { id: 'summary', label: 'Summary' },
  ]
  protected readonly auto = new URLSearchParams(window.location.search).get('mode') === 'hover'
  protected readonly options = { placeholder: 'Find a section', clearOnCollapse: true }
  protected readonly mounted = signal(true)
  protected readonly expanded = signal(true)
  protected readonly locked = signal(false)
  protected readonly attempted = signal('')
  protected readonly selection = signal<string[]>([])
  protected recordSelection(id: string) {
    this.selection.update((ids) => [...ids, id])
  }
}
