import {
  Attachments,
  TrAttachments,
  type Attachment,
  type AttachmentListEmits,
  type AttachmentListProps,
  type DisplayVariant,
  type FileStatus,
  type FileTypeMatcher,
  type RawFileAttachment,
  type UrlAttachment,
} from '@opentiny/tiny-robot'
import { defineComponent, h } from 'vue'

// The root also exports a component value called ActionButton, so consume the attachment type through props.
type ActionButton = NonNullable<AttachmentListProps['actions']>[number]
const fileIcon = defineComponent(() => () => h('span', 'Text file'))
const status: FileStatus = 'error'
const variant: DisplayVariant = 'card'
const remote: UrlAttachment = { id: 'report', url: '/report.pdf', status }
const local: RawFileAttachment = { id: 'notes', rawFile: new File(['ok'], 'notes.txt') }
const nativeFile: File = local.rawFile
const items: Attachment[] = [remote, local]
const matcher: FileTypeMatcher = {
  type: 'text',
  matcher: (file) => (file instanceof File ? file.name : file).endsWith('.txt'),
  icon: fileIcon,
}
const action: ActionButton = { type: 'copy', label: 'Copy', handler: (file: Attachment) => void file.id }
const props = {
  items,
  variant,
  wrap: false,
  disabled: false,
  fileIcons: { text: fileIcon },
  fileMatchers: [matcher],
  actions: [action],
} satisfies AttachmentListProps

declare const emit: AttachmentListEmits
const original: InstanceType<typeof Attachments>['$props'] = props
const alias: InstanceType<typeof TrAttachments>['$props'] = {
  ...props,
  'onUpdate:items': (remaining: Attachment[]) => emit('update:items', remaining),
  onRemove: (file: Attachment) => emit('remove', file),
  onRetry: (file: Attachment) => emit('retry', file),
  onDownload: (event: MouseEvent, file: Attachment) => emit('download', event, file),
  onPreview: (event: MouseEvent, file: Attachment) => emit('preview', event, file),
  onAction: (payload: { action: ActionButton; file: Attachment }) => emit('action', payload),
}

// @ts-expect-error An attachment needs a URL or a native File.
const invalid: Attachment = { id: 'missing-source' }
// @ts-expect-error Download receives the MouseEvent before the file.
emit('download', remote, new MouseEvent('click'))
// @ts-expect-error Component listeners must preserve the public argument order.
const wrongOrder: typeof alias.onDownload = (file: Attachment, event: MouseEvent) => emit('download', event, file)

void [original, alias, invalid, wrongOrder, nativeFile]
