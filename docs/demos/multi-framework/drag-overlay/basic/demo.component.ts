import { ChangeDetectionStrategy, Component, signal } from '@angular/core'
import { TrDragOverlayComponent, TrDropzoneDirective, type DropzoneDraggingChange } from '@opentiny/tiny-robot-angular'
import '@opentiny/tiny-robot-styles'

@Component({
  selector: 'demo-drag-overlay',
  imports: [TrDragOverlayComponent, TrDropzoneDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="file-drop-target"
      [trDropzone]="{ accept: '.txt' }"
      (dropzoneDrop)="receive($event)"
      (dropzoneError)="rejected.set($event.message)"
      (dropzoneDraggingChange)="draggingChanged($event)"
    >
      将 .txt 文件拖到此处
    </div>
    <tr-drag-overlay [isDragging]="target() !== null" [dragTarget]="target()" overlayTitle="松开以接收文件" />
    <div role="status">
      @if (accepted()) {
        <div>已接收 {{ accepted() }}</div>
      }
      @if (rejected()) {
        <div>{{ rejected() }}</div>
      }
    </div>
  `,
  styles: `
    /* @example-styles */
  `,
})
export class Demo {
  readonly target = signal<HTMLElement | null>(null)
  readonly accepted = signal('')
  readonly rejected = signal('')

  receive(files: File[]) {
    this.accepted.set(files.map((file) => file.name).join('、'))
  }

  draggingChanged({ dragging, element }: DropzoneDraggingChange) {
    this.target.set(element)
    if (dragging) {
      this.accepted.set('')
      this.rejected.set('')
    }
  }
}
