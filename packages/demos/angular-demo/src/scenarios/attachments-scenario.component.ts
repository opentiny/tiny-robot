import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core'
import { TrAttachmentsComponent, type Attachment, type AttachmentMouseEvent } from '@opentiny/tiny-robot-angular'

const report = { id: 'report', url: '/report.pdf', status: 'error', message: 'Upload interrupted' } satisfies Attachment
const notes = { id: 'notes', url: '/notes.txt', status: 'success' } satisfies Attachment
const imageUrl = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="2" height="2"/%3E'

@Component({
  selector: 'demo-attachments',
  imports: [TrAttachmentsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section aria-label="Attachments">
      <div
        data-testid="attachment-host"
        [style.width.px]="visual() || narrow() ? 320 : null"
        [style.max-width]="visual() || narrow() ? '100%' : null"
      >
        <tr-attachments
          [items]="visual() ? visualItems : items()"
          [disabled]="disabled()"
          [wrap]="!visual() && !narrow()"
          variant="card"
          (retry)="retry($event)"
          (download)="download($event)"
          (preview)="preview($event)"
          (remove)="record('remove', $event.id)"
          (itemsChange)="onItemsChange($event)"
        />
      </div>
      @if (!visual()) {
        <div class="demo-row">
          <button type="button" (click)="items.set([])">Clear attachments</button>
          <button type="button" (click)="restoreDisabled()">Restore disabled attachments</button>
          <button type="button" (click)="showNarrowList()">Show narrow list</button>
          <button type="button" (click)="showPreviews()">Show preview files</button>
          <button type="button" (click)="cancelPreview.set(true)">Cancel previews</button>
          <button type="button" (click)="showLocalFile()">Show local file</button>
        </div>
        <output data-testid="attachment-calls">{{ stringify(calls()) }}</output>
      }
    </section>
  `,
})
export class AttachmentsScenarioComponent {
  readonly visual = input(false)
  protected readonly items = signal<Attachment[]>([report, notes])
  protected readonly disabled = signal(false)
  protected readonly narrow = signal(false)
  protected readonly cancelPreview = signal(false)
  protected readonly calls = signal<unknown[][]>([])
  protected readonly stringify = JSON.stringify
  protected readonly visualItems: Attachment[] = [
    notes,
    { id: 'summary', url: '/summary.pdf', status: 'success' },
    { ...report, name: 'quarterly-accounting-report-with-a-long-filename.pdf' },
  ]

  protected record(...args: unknown[]) {
    this.calls.update((current) => [...current, args])
  }

  protected retry(file: Attachment) {
    this.record('retry', file.id)
    this.items.update((current) =>
      current.map((item) => (item.id === file.id ? { ...item, status: 'success', message: '' } : item)),
    )
  }

  protected download({ event, file }: AttachmentMouseEvent) {
    if (file.id !== 'local') event.preventDefault()
    this.record('download', file.id)
  }

  protected preview({ event, file }: AttachmentMouseEvent) {
    if (this.cancelPreview()) event.preventDefault()
    this.record('preview', file.id)
  }

  protected onItemsChange(items: Attachment[]) {
    this.record(
      'update:items',
      items.map(({ id }) => id),
    )
    this.items.set(items)
  }

  protected restoreDisabled() {
    this.items.set([report, notes])
    this.disabled.set(true)
  }

  protected showNarrowList() {
    this.narrow.set(true)
    this.items.set([notes, { id: 'archive', url: '/quarterly-accounting-archive-with-a-long-filename.txt' }, report])
  }

  protected showPreviews() {
    this.items.set([
      { id: 'first', name: 'first.png', url: imageUrl },
      { id: 'second', name: 'second.png', url: imageUrl },
      { id: 'failed', name: 'failed.png', url: imageUrl, status: 'error' },
    ])
  }

  protected showLocalFile() {
    this.items.set([{ id: 'local', rawFile: new File(['local attachment contents'], 'local.txt') }])
  }
}

const fixtureUrl = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="160" height="120"/%3E'

@Component({
  selector: 'demo-attachments-visual',
  imports: [AttachmentsScenarioComponent, TrAttachmentsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="visual-stage-box">
      @if (scenario() === 'no-wrap-end') {
        <demo-attachments [visual]="true" />
      } @else {
        <tr-attachments [items]="filesAndStatus" [wrap]="true" />
      }
    </section>
  `,
})
export class AttachmentsVisualComponent {
  readonly scenario = input.required<string>()
  protected readonly filesAndStatus: Attachment[] = [
    {
      id: 'att-1',
      name: 'visual-baseline-spec.pdf',
      url: fixtureUrl,
      size: 245760,
      fileType: 'pdf',
      status: 'success',
    },
    {
      id: 'att-2',
      name: 'component-matrix.xlsx',
      url: fixtureUrl,
      size: 51200,
      fileType: 'excel',
      status: 'uploading',
      message: '上传中 65%',
    },
    {
      id: 'att-3',
      name: 'architecture-diagram.png',
      url: fixtureUrl,
      size: 128000,
      fileType: 'image',
      status: 'success',
    },
    {
      id: 'att-4',
      name: 'broken-upload.docx',
      url: fixtureUrl,
      size: 18432,
      fileType: 'word',
      status: 'error',
      message: '上传失败',
    },
  ]
}
