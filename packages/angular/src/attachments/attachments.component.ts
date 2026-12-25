import { NgTemplateOutlet } from '@angular/common'
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  TemplateRef,
  afterRenderEffect,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  viewChild,
} from '@angular/core'
import {
  DEFAULT_ATTACHMENT_ACTIONS,
  formatFileSize,
  getAttachmentIcon,
  getAttachmentPreview,
  getAttachmentVariant,
  normalizeAttachments,
  type Attachment,
  type AttachmentAction,
  type AttachmentMatcher,
  type DisplayVariant,
  type NormalizedAttachment,
} from '@opentiny/tiny-robot-core/attachments'
import { createAttachmentDownloader, openButtonDialog } from '@opentiny/tiny-robot-core/dom'
import {
  IconArrowLeft,
  IconArrowRight,
  IconClose,
  IconError,
  IconUploadLoading,
  IconFileRemove,
  IconFileImage,
  IconFilePdf,
  IconFileWord,
  IconFileExcel,
  IconFilePpt,
  IconFileFolder,
  IconFileOther,
  type RawSvgIconDescriptor,
} from '@opentiny/tiny-robot-svgs/raw'
import { TrSvgIconDirective, isRawSvgIconDescriptor } from '../svg-icon/tr-svg-icon.directive'

export type AttachmentIcon = RawSvgIconDescriptor | TemplateRef<unknown>
export interface FileTypeMatcher extends AttachmentMatcher {
  icon?: AttachmentIcon
}
export interface AttachmentMouseEvent {
  event: MouseEvent
  file: Attachment
}

const defaultIcons = {
  image: IconFileImage,
  pdf: IconFilePdf,
  word: IconFileWord,
  excel: IconFileExcel,
  ppt: IconFilePpt,
  folder: IconFileFolder,
  other: IconFileOther,
}

@Component({
  selector: 'tr-attachments',
  imports: [NgTemplateOutlet, TrSvgIconDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: block' },
  template: `
    <div class="tr-attachments">
      @if (files().length) {
        <div
          class="tr-attachments__file-list"
          [class.wrap]="wrap()"
          [class.no-wrap]="!wrap()"
          (click)="$event.stopPropagation()"
        >
          @for (file of files(); track file.id) {
            <div
              [class]="cardClass(file)"
              [attr.data-file-type]="file.fileType"
              (click)="picture() && showPreview($event, file)"
            >
              @if (!disabled()) {
                <button
                  type="button"
                  class="tr-file-card__close-btn"
                  aria-label="移除文件"
                  (click)="removeFile($event, file)"
                >
                  <svg [trSvgIcon]="icons.remove"></svg>
                </button>
              }
              <ng-template #statusOverlay>
                @if (file.status !== 'success') {
                  <div
                    class="tr-file-card__status-overlay"
                    [class.tr-file-card__status-overlay--picture]="picture()"
                    [class.tr-file-card__status-overlay--icon]="!picture()"
                  >
                    @if (file.status === 'uploading') {
                      <div class="tr-file-card__status-icon tr-file-card__status-icon--loading">
                        <svg [trSvgIcon]="icons.loading"></svg>
                        @if (picture() && file.message) {
                          <span class="tr-file-card__status-icon--loading-text">{{ file.message }}</span>
                        }
                      </div>
                    } @else {
                      <svg
                        [trSvgIcon]="icons.error"
                        class="tr-file-card__status-icon tr-file-card__status-icon--error"
                        [attr.aria-label]="picture() ? '解析失败' : null"
                      ></svg>
                    }
                  </div>
                }
              </ng-template>
              @if (picture()) {
                <div class="tr-file-card__picture-container">
                  <img [attr.src]="file.url" [alt]="file.name" class="tr-file-card__picture-img" />
                  @if (file.status === 'success') {
                    <div class="tr-file-card__picture-overlay">
                      <span class="tr-file-card__picture-overlay-text">预览</span>
                    </div>
                  }
                  <ng-container *ngTemplateOutlet="statusOverlay" />
                </div>
              } @else {
                <div class="tr-file-card__default-container">
                  <div
                    class="tr-file-card__icon"
                    [class.tr-file-card__icon--clickable]="file.fileType === 'image'"
                    (click)="previewIcon($event, file)"
                  >
                    <div class="tr-file-card__icon-wrapper">
                      @let icon = fileIcon(file.fileType);
                      @if (isRawIcon(icon)) {
                        <svg [trSvgIcon]="icon" class="tr-file-card__file-icon"></svg>
                      } @else {
                        <span class="tr-file-card__file-icon"><ng-container *ngTemplateOutlet="icon" /></span>
                      }
                      <ng-container *ngTemplateOutlet="statusOverlay" />
                    </div>
                  </div>
                  <div class="tr-file-card__content">
                    <div class="tr-file-card__info">
                      <div class="tr-file-card__name" [title]="file.name">{{ file.name }}</div>
                      <div class="tr-file-card__status">
                        @switch (file.status) {
                          @case ('success') {
                            <div class="tr-file-card__status-success">
                              <div class="tr-file-card__status-info">
                                <span class="tr-file-card__file-type">{{ file.fileType.toUpperCase() || 'FILE' }}</span>
                                @if (file.size) {
                                  <span class="tr-file-card__file-size">{{ formatSize(file.size) }}</span>
                                }
                              </div>
                              <div class="tr-file-card__actions">
                                @for (entry of actions(); track $index) {
                                  <div class="tr-file-card__action-btn">
                                    @if (entry.type === 'download') {
                                      <a
                                        class="tr-file-card__action-btn--download"
                                        [href]="file.url || '#'"
                                        [target]="file.url ? '_blank' : '_self'"
                                        (click)="runAction($event, entry, file)"
                                        >{{ entry.label }}</a
                                      >
                                    } @else {
                                      <button
                                        type="button"
                                        [class]="'tr-file-card__action-btn--' + entry.type"
                                        (click)="runAction($event, entry, file)"
                                      >
                                        {{ entry.label }}
                                      </button>
                                    }
                                  </div>
                                }
                              </div>
                            </div>
                          }
                          @case ('uploading') {
                            <div class="tr-file-card__status-uploading">
                              <span class="tr-file-card__uploading-text">上传中...</span>
                            </div>
                          }
                          @case ('error') {
                            <div class="tr-file-card__status-error">
                              <span class="tr-file-card__error-text">上传失败</span>
                              <button type="button" class="tr-file-card__retry-btn" (click)="retry.emit(file)">
                                重试
                              </button>
                            </div>
                          }
                        }
                      </div>
                    </div>
                  </div>
                </div>
              }
            </div>
          }
        </div>
      }
      @if (activePreview(); as current) {
        <dialog
          #previewDialog
          class="tr-image-preview"
          aria-label="图片预览"
          (click)="$event.target === $event.currentTarget && closePreview()"
          (cancel)="$event.preventDefault(); closePreview()"
        >
          <button type="button" class="tr-image-preview__close" aria-label="关闭预览" (click)="closePreview()">
            <svg [trSvgIcon]="icons.close"></svg>
          </button>
          <div class="tr-image-preview__main">
            <button
              type="button"
              class="tr-image-preview__nav tr-image-preview__nav--left"
              aria-label="上一张"
              [disabled]="current.index === 0"
              (click)="selectImage(current.index - 1)"
            >
              <svg [trSvgIcon]="icons.left"></svg>
            </button>
            <div class="tr-image-preview__content">
              <img
                class="tr-image-preview__image"
                [attr.src]="current.images[current.index].url"
                [alt]="current.images[current.index].name"
              />
            </div>
            <button
              type="button"
              class="tr-image-preview__nav tr-image-preview__nav--right"
              aria-label="下一张"
              [disabled]="current.index === current.images.length - 1"
              (click)="selectImage(current.index + 1)"
            >
              <svg [trSvgIcon]="icons.right"></svg>
            </button>
          </div>
          <div class="tr-image-preview__footer">
            <div class="tr-image-preview__thumbnails">
              @for (image of current.images; track image.id; let index = $index) {
                <div
                  class="tr-image-preview__thumbnail"
                  [class.tr-image-preview__thumbnail--active]="index === current.index"
                  (click)="selectImage(index)"
                >
                  <img [attr.src]="image.url" [alt]="image.name" />
                </div>
              }
            </div>
          </div>
        </dialog>
      }
    </div>
  `,
})
export class TrAttachmentsComponent {
  readonly items = input<readonly Attachment[]>()
  readonly variant = input<DisplayVariant>('auto')
  readonly wrap = input(false)
  readonly disabled = input(false)
  readonly fileIcons = input<Record<string, AttachmentIcon>>()
  readonly fileMatchers = input<readonly FileTypeMatcher[]>()
  readonly actions = input<readonly AttachmentAction[]>(DEFAULT_ATTACHMENT_ACTIONS)
  readonly itemsChange = output<Attachment[]>()
  readonly remove = output<Attachment>()
  readonly retry = output<Attachment>()
  readonly download = output<AttachmentMouseEvent>()
  readonly preview = output<AttachmentMouseEvent>()
  readonly action = output<{ action: AttachmentAction; file: Attachment }>()

  private readonly removed = linkedSignal({ source: this.items, computation: () => new Set<string>() })
  private readonly downloader = createAttachmentDownloader()
  private readonly previewDialog = viewChild<ElementRef<HTMLDialogElement>>('previewDialog')
  protected readonly files = computed(() =>
    normalizeAttachments(this.items(), this.fileMatchers()).filter((file) => !this.removed().has(file.id)),
  )
  protected readonly picture = computed(() => getAttachmentVariant(this.files(), this.variant()) === 'picture')
  protected readonly activePreview = signal<{ images: Attachment[]; index: number } | undefined>(undefined)
  private disposed = false
  protected readonly formatSize = formatFileSize
  protected readonly isRawIcon = isRawSvgIconDescriptor
  protected readonly icons = {
    remove: IconFileRemove,
    error: IconError,
    loading: IconUploadLoading,
    close: IconClose,
    left: IconArrowLeft,
    right: IconArrowRight,
  }

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.disposed = true
      this.downloader.dispose()
    })
    afterRenderEffect({
      write: (cleanup) => {
        const dialog = this.previewDialog()?.nativeElement
        if (dialog) cleanup(openButtonDialog(dialog))
      },
    })
  }

  protected cardClass(file: NormalizedAttachment) {
    return (
      (this.picture() ? 'tr-file-card--picture' : 'tr-file-card') +
      ' tr-file-card--' +
      file.fileType +
      ' tr-file-card--' +
      file.status
    )
  }

  protected fileIcon(type: string) {
    return getAttachmentIcon<AttachmentIcon>(type, this.fileIcons(), this.fileMatchers(), defaultIcons)
  }

  protected removeFile(event: MouseEvent, file: NormalizedAttachment) {
    event.stopPropagation()
    if (this.disabled()) return
    this.removed.update((removed) => new Set([...removed, file.id]))
    const remaining = this.files()
    this.remove.emit(file)
    this.itemsChange.emit(remaining)
  }

  protected showPreview(event: MouseEvent, file: Attachment, files: readonly Attachment[] = this.files()) {
    const selected = getAttachmentPreview(files, file)
    this.preview.emit({ event, file })
    if (event.defaultPrevented || this.disposed) return
    if (selected) this.activePreview.set(selected)
  }

  protected previewIcon(event: MouseEvent, file: Attachment) {
    event.stopPropagation()
    if (file.fileType === 'image') this.showPreview(event, file)
  }

  protected selectImage(index: number) {
    this.activePreview.update((current) => current && { ...current, index })
  }

  protected closePreview() {
    const dialog = this.previewDialog()?.nativeElement
    if (dialog?.open) dialog.close()
    this.activePreview.set(undefined)
  }

  protected runAction(event: MouseEvent, action: AttachmentAction, file: Attachment) {
    event.stopPropagation()
    const files = this.files()
    action.handler?.(file)
    if (action.type === 'download') {
      this.download.emit({ event, file })
      if (!this.disposed) this.downloader.download(event, file)
      else if (file.rawFile && !file.url) event.preventDefault()
    } else if (action.type === 'preview') {
      this.showPreview(event, file, files)
    } else {
      this.action.emit({ action, file })
    }
  }
}
