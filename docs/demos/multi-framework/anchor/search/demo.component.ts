import { Component, signal } from '@angular/core'
import { TrAnchorComponent } from '@opentiny/tiny-robot-angular'
import '@opentiny/tiny-robot-styles'
import { items, options } from './chapters'

@Component({
  selector: 'demo-anchor',
  imports: [TrAnchorComponent],
  template: `
    <button type="button" (click)="query.set('')">清空搜索</button>
    <div class="chapter-frame">
      <div #container class="chapters">
        @for (item of items; track item.id) {
          <section [attr.data-anchor-id]="item.id">
            <strong>{{ item.label }}</strong>
            <p>{{ item.text }}</p>
          </section>
        }
      </div>
      <tr-anchor
        [items]="items"
        [scrollContainer]="container"
        [activeOffset]="0"
        expandTrigger="manual"
        [expanded]="true"
        [searchOptions]="options"
        [searchQuery]="query()"
        (searchQueryChange)="query.set($event)"
        emptyText="未找到章节"
      />
    </div>
  `,
  styles: `
    /* @example-styles */
  `,
})
export class Demo {
  readonly items = items
  readonly options = options
  readonly query = signal('')
}
