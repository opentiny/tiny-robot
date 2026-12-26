import { NgTemplateOutlet } from '@angular/common'
import {
  ChangeDetectionStrategy,
  Component,
  Directive,
  TemplateRef,
  contentChild,
  effect,
  inject,
  input,
  signal,
} from '@angular/core'
import { observeDragOverlay, type DragOverlayPosition } from '@opentiny/tiny-robot-core/dom'
import { IconDragOverlayUpload } from '@opentiny/tiny-robot-svgs/raw'
import { TrSvgIconDirective } from '../svg-icon/tr-svg-icon.directive'

export interface DragOverlayContext {
  isDragging: boolean
}

@Directive({ selector: 'ng-template[trDragOverlayContent]' })
export class TrDragOverlayContentDirective {
  readonly template = inject(TemplateRef<DragOverlayContext>)

  static ngTemplateContextGuard(_: TrDragOverlayContentDirective, _context: unknown): _context is DragOverlayContext {
    return true
  }
}

@Component({
  selector: 'tr-drag-overlay',
  imports: [NgTemplateOutlet, TrSvgIconDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'tr-drag-overlay',
    '[class.fullscreen]': 'fullscreen()',
    '[style]': "position() ?? { display: 'none' }",
  },
  template: `
    @if (isDragging()) {
      @if (content(); as custom) {
        <ng-container *ngTemplateOutlet="custom.template; context: { isDragging: isDragging() }" />
      } @else {
        <div class="tr-drag-overlay__content">
          <div class="tr-drag-overlay__icon">
            <svg [trSvgIcon]="icon" width="80" height="80" role="img" aria-label="上传文件"></svg>
          </div>
          <div class="tr-drag-overlay__text">
            <div class="tr-drag-overlay__title">{{ overlayTitle() }}</div>
            <div class="tr-drag-overlay__description">
              @for (line of overlayDescription(); track $index) {
                <span>{{ line }}</span>
              }
            </div>
          </div>
        </div>
      }
    }
  `,
})
export class TrDragOverlayComponent {
  readonly isDragging = input(false)
  readonly dragTarget = input<HTMLElement | null>(null)
  readonly fullscreen = input(false)
  readonly overlayTitle = input('')
  readonly overlayDescription = input<string[]>([])
  readonly content = contentChild(TrDragOverlayContentDirective)
  protected readonly icon = IconDragOverlayUpload
  protected readonly position = signal<DragOverlayPosition | null>(null)

  constructor() {
    effect((onCleanup) => {
      const target = this.isDragging() ? this.dragTarget() : null
      this.position.set(null)
      if (target) onCleanup(observeDragOverlay(target, (position) => this.position.set(position)))
    })
  }
}
