import {
  Sender,
  TrSender,
  useSenderContentRegistration,
  useSenderContext,
  type Attachment,
  type SenderEmits,
  type SenderSlots,
  type SpeechCallbacks,
  type SpeechConfig,
  type SpeechHandler,
  type StructuredData,
} from '@opentiny/tiny-robot'
import { h } from 'vue'

const alias: typeof Sender = TrSender
const mentions = [{ id: 'ada', label: 'Ada', value: 'engineer' }]
const items = [{ type: 'block' as const, content: 'draft' }]
const props: InstanceType<typeof Sender>['$props'] = {
  modelValue: 'draft',
  mode: 'multiple',
  submitType: 'ctrlEnter',
  defaultActions: { clear: { disabled: true }, submit: { tooltip: 'Send' } },
  extensions: [
    Sender.Mention.configure({ items: mentions }),
    Sender.Suggestion.configure({}),
    Sender.Template.configure({ items }),
    Sender.mention(mentions),
    Sender.suggestion([]),
    Sender.template(items),
  ],
  'onUpdate:modelValue': (text) => text.trim(),
  onSubmit: (text, structured, extra) => {
    text.trim()
    structured?.forEach((node) => {
      if (node.type === 'mention') void node.value
    })
    for (const { source, payload } of extra?.externalPayloads ?? []) {
      if (source === 'attachments' && Array.isArray(payload)) {
        const files: unknown[] = payload
        files.forEach((file) => {
          if (file && typeof file === 'object' && 'rawFile' in file && file.rawFile instanceof File)
            void file.rawFile.name
        })
      }
    }
  },
}
const slots: SenderSlots = {
  'actions-inline': ({ insert, append, replace, focus, blur, disabled, loading, hasContent }) => {
    if (!disabled && !loading) {
      insert('x')
      append('y')
      replace('z')
      focus()
      blur()
    }
    return h('output', String(hasContent))
  },
  content: ({ editor }) => h('output', editor?.getText()),
}
declare const sender: InstanceType<typeof TrSender>
declare const emit: SenderEmits
const data: StructuredData = [{ type: 'mention', content: 'Ada', value: 'engineer' }]
const attachment: Attachment = { id: 'note', rawFile: new File(['note'], 'note.txt') }
emit('submit', 'draft')
emit('submit', '@Ada', data)
emit('submit', '', undefined, { externalPayloads: [{ source: 'attachments', payload: [attachment] }] })
const unregister = useSenderContentRegistration()?.('notes', () => [attachment])
unregister?.()
sender.setContent('new draft')
sender.getContent().toUpperCase()
sender.focus()
sender.blur()
sender.submit()
sender.clear()
sender.cancel()
sender.editor?.commands.insertMention({ label: 'Ada', value: 'engineer' }) satisfies boolean | undefined
sender.editor?.commands.setTemplateData(items) satisfies boolean | undefined
sender.editor?.commands.insertTemplateSelect({ options: [{ label: 'One', value: 'one' }] })
useSenderContext().canSubmit.value satisfies boolean
// @ts-expect-error Sender only accepts the documented modes.
const wrongMode: typeof props.mode = 'auto'
// @ts-expect-error Model updates must carry a string.
emit('update:modelValue', 42)
void [alias, props, slots, wrongMode]

class LanguageSpeechHandler implements SpeechHandler {
  start(callbacks: SpeechCallbacks, lang = 'zh-CN') {
    void callbacks
    void lang
  }
  stop() {}
  isSupported() {
    return true
  }
}

const languageConfig: SpeechConfig = { customHandler: new LanguageSpeechHandler() }
void languageConfig
