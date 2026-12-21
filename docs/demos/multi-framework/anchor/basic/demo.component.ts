import { Component, signal } from '@angular/core'
import { TrAnchorComponent } from '@opentiny/tiny-robot-angular'
import '@opentiny/tiny-robot-styles'
import { items } from './chapters'

@Component({
  selector: 'demo-anchor',
  imports: [TrAnchorComponent],
  template: `
    <output>最近选择：{{ selected() || '暂无' }}</output>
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
        (selected)="selected.set($event.label)"
      />
    </div>
  `,
  styles: `
    /* @example-styles */
  `,
})
export class Demo {
  readonly items = items
  readonly selected = signal('')
}
