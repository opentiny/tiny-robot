import { NgTemplateOutlet } from '@angular/common'
import { ChangeDetectionStrategy, Component, contentChild, inject, input } from '@angular/core'
import type { LayoutSide } from '@opentiny/tiny-robot-core/layout'
import { TR_LAYOUT_CONTEXT } from './layout-context'
import { TrLayoutAsideToggleTemplateDirective } from './layout-aside-toggle-templates'

@Component({
  selector: 'tr-layout-aside-toggle',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet],
  template: `<button type="button" class="tr-layout-aside-toggle" [disabled]="disabled()" (click)="toggle()">
    @if (template(); as tpl) {
      <ng-container
        [ngTemplateOutlet]="tpl.templateRef"
        [ngTemplateOutletContext]="{ $implicit: isOpen(), isOpen: isOpen() }"
      />
    } @else {
      <ng-content>{{ label() }}</ng-content>
    }
  </button>`,
})
export class TrLayoutAsideToggleComponent {
  readonly side = input.required<LayoutSide>()
  readonly disabled = input(false)
  readonly template = contentChild(TrLayoutAsideToggleTemplateDirective)
  private readonly context = inject(TR_LAYOUT_CONTEXT)
  protected isOpen() {
    return this.context.isOpen(this.side())
  }
  protected label() {
    const open = this.isOpen()
    return this.side() === 'left'
      ? open
        ? 'Collapse navigation'
        : 'Expand navigation'
      : open
        ? 'Hide side panel'
        : 'Show side panel'
  }
  protected toggle() {
    if (!this.disabled()) this.context.toggle(this.side())
  }
}
