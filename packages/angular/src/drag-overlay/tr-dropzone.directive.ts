import { Directive, ElementRef, inject, input, output, type OnChanges, type OnDestroy } from '@angular/core'
import type { DropzoneOptions, FileRejection } from '@opentiny/tiny-robot-core/drag-overlay'
import { bindDropzone } from '@opentiny/tiny-robot-core/dom'

export interface DropzoneDraggingChange {
  dragging: boolean
  element: HTMLElement | null
}

@Directive({ selector: '[trDropzone]' })
export class TrDropzoneDirective implements OnChanges, OnDestroy {
  readonly trDropzone = input<DropzoneOptions | ''>({})
  readonly dropzoneDrop = output<File[]>()
  readonly dropzoneError = output<FileRejection>()
  readonly dropzoneDraggingChange = output<DropzoneDraggingChange>()
  private readonly target = inject(ElementRef<HTMLElement>).nativeElement
  private controller?: ReturnType<typeof bindDropzone>

  ngOnChanges() {
    this.bind()
  }

  ngOnInit() {
    if (!this.controller) this.bind()
  }

  ngOnDestroy() {
    this.controller?.destroy()
  }

  private bind() {
    const binding = {
      ...(this.trDropzone() || {}),
      onDrop: (files: File[]) => this.dropzoneDrop.emit(files),
      onError: (rejection: FileRejection) => this.dropzoneError.emit(rejection),
      onDraggingChange: (dragging: boolean, element: HTMLElement | null) =>
        this.dropzoneDraggingChange.emit({ dragging, element }),
    }
    if (this.controller) this.controller.update(binding)
    else this.controller = bindDropzone(this.target, binding)
  }
}
