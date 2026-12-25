import { Component, computed, signal, viewChild, type ElementRef } from '@angular/core'
import {
  TrDragOverlayComponent,
  TrDragOverlayContentDirective,
  TrDropzoneDirective,
  type DropzoneDraggingChange,
  type FileRejection,
} from '@opentiny/tiny-robot-angular'

@Component({
  selector: 'app-drag-overlay-scenario',
  imports: [TrDragOverlayComponent, TrDragOverlayContentDirective, TrDropzoneDirective],
  template: `
    <section aria-label="File drag and drop" class="demo-card">
      <div class="demo-row">
        <button type="button" [attr.aria-pressed]="disabled()" (click)="disabled.set(!disabled())">
          Disable dropzone
        </button>
        <button type="button" (click)="target.set(alternate()?.nativeElement ?? null)">Switch overlay target</button>
        <button type="button" (click)="removeAlternate()">Remove alternate target</button>
        @if (bound()) {
          <button type="button" (click)="bound.set(false)">Unmount dropzone</button>
        } @else {
          <button type="button" (click)="mountNext()">Mount next dropzone</button>
        }
      </div>
      @if (bound()) {
        <div data-testid="dropzone-instance">
          <div style="width: 380px; height: 230px; overflow: auto" data-testid="drop-scroll-host">
            <div style="height: 540px; padding-top: 48px">
              <div
                [trDropzone]="options()"
                (dropzoneDraggingChange)="dragChanged($event)"
                (dropzoneError)="reject($event)"
                (dropzoneDrop)="accept($event)"
                style="width: 290px; height: 144px; outline: 1px dashed currentColor"
                data-testid="dropzone"
              >
                <span data-testid="drop-child">Drop files here</span>
              </div>
              @if (showAlternate()) {
                <div
                  #alternate
                  style="margin-left: 32px; width: 250px; height: 128px; outline: 1px dashed currentColor"
                  data-testid="alternate-target"
                >
                  Alternate target
                </div>
              }
            </div>
          </div>
          @if (dragging() && target()) {
            <tr-drag-overlay [isDragging]="dragging()" [dragTarget]="target()" data-testid="drop-overlay">
              <ng-template trDragOverlayContent let-isDragging="isDragging">
                @if (isDragging) {
                  <span>Drop files in zone {{ instance() }}</span>
                }
              </ng-template>
            </tr-drag-overlay>
          }
        </div>
      }
      <output data-testid="drop-calls">{{ log() }}</output>
    </section>
  `,
})
export class DragOverlayScenarioComponent {
  readonly disabled = signal(new URLSearchParams(location.search).get('disabled') === 'true')
  readonly instance = signal(1)
  readonly bound = signal(true)
  readonly showAlternate = signal(true)
  readonly dragging = signal(false)
  readonly target = signal<HTMLElement | null>(null)
  readonly alternate = viewChild<ElementRef<HTMLDivElement>>('alternate')
  readonly options = computed(() => ({ accept: '.txt', maxSize: 4, maxFiles: 3, disabled: this.disabled() }))
  private readonly calls = signal<unknown[][]>([])
  readonly log = computed(() => JSON.stringify(this.calls()))

  dragChanged({ dragging, element }: DropzoneDraggingChange) {
    this.record('dragging', dragging, element?.dataset.testid ?? null)
    this.dragging.set(dragging)
    this.target.set(element)
  }

  accept(files: File[]) {
    this.record(
      'drop',
      files.map(({ name }) => name),
    )
  }

  reject({ code, files }: FileRejection) {
    this.record(
      'error',
      code,
      files.map(({ name }) => name),
    )
  }

  removeAlternate() {
    this.showAlternate.set(false)
    this.target.set(null)
  }

  mountNext() {
    this.instance.update((value) => value + 1)
    this.bound.set(true)
  }

  private record(...args: unknown[]) {
    this.calls.update((previous) => [...previous, [this.instance(), ...args]])
  }
}
