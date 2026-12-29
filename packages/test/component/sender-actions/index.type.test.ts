import {
  ActionButton,
  ClearButton,
  DefaultActionButtons,
  SubmitButton,
  TrActionButton,
  TrClearButton,
  TrDefaultActionButtons,
  TrSubmitButton,
  TrUploadButton,
  TrVoiceButton,
  TrWordCounter,
  UploadButton,
  VoiceButton,
  WordCounter,
  type ActionButtonProps,
  type SpeechConfig,
  type SpeechHandler,
  type UploadButtonEmits,
} from '@opentiny/tiny-robot'
import { h } from 'vue'

const aliases: [
  typeof ActionButton,
  typeof ClearButton,
  typeof DefaultActionButtons,
  typeof SubmitButton,
  typeof UploadButton,
  typeof VoiceButton,
  typeof WordCounter,
] = [
  TrActionButton,
  TrClearButton,
  TrDefaultActionButtons,
  TrSubmitButton,
  TrUploadButton,
  TrVoiceButton,
  TrWordCounter,
]
const button = {
  icon: h('span', '★'),
  disabled: true,
  active: true,
  size: '32px',
  tooltip: () => h('span', 'Action'),
  tooltipPlacement: 'bottom',
} satisfies ActionButtonProps
const upload: InstanceType<typeof UploadButton>['$props'] = {
  accept: '.txt',
  multiple: true,
  reset: true,
  maxCount: 2,
  maxSize: 1,
  onSelect: (files) => files.map((file) => file.name),
  onError: (error, files) => [error.message, files?.map((file) => file.size)],
}
const handler: SpeechHandler = {
  isSupported: () => true,
  start(callbacks) {
    callbacks.onStart()
    callbacks.onInterim('pending')
    callbacks.onFinal('done')
    callbacks.onEnd()
  },
  stop() {},
}
const speechConfig = {
  lang: 'zh-CN',
  continuous: true,
  autoReplace: true,
  customHandler: handler,
} satisfies SpeechConfig
const voice: InstanceType<typeof VoiceButton>['$props'] = {
  speechConfig,
  autoInsert: false,
  onButtonClick: (recording, preventDefault) => {
    if (recording) preventDefault()
  },
  'onSpeech-start': () => {},
  'onSpeech-interim': (text) => text.trim(),
  'onSpeech-final': (text) => text.trim(),
  'onSpeech-end': (text) => text?.trim(),
  'onSpeech-error': (error) => error.message,
}
declare const voiceButton: InstanceType<typeof TrVoiceButton>
voiceButton.start()
voiceButton.stop()
voiceButton.speechState.isRecording satisfies boolean
declare const uploadEmit: UploadButtonEmits
// @ts-expect-error File selections carry native Files, not names.
uploadEmit('select', ['note.txt'])
// @ts-expect-error A custom handler must implement stop.
const incomplete: SpeechHandler = { isSupported: () => true, start() {} }
void [aliases, button, upload, voice, incomplete]
