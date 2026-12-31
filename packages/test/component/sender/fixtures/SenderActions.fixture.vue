<script setup lang="ts">
import { computed, defineComponent, h, onBeforeUnmount, onMounted, ref } from 'vue'
import { Extension } from '@tiptap/vue-3'
import { Plugin } from '@tiptap/pm/state'
import {
  ActionButton,
  TrSender as Sender,
  UploadButton,
  VoiceButton,
  WordCounter,
  type DefaultActions,
  type SenderSubmitExtra,
  type SpeechCallbacks,
  type SpeechConfig,
  type SpeechHandler,
  type StructuredData,
  type TemplateItem,
} from '@opentiny/tiny-robot'
import { AliyunSpeechHandler } from '../../../../../docs/demos/sender/speechHandlers'

interface Props {
  clearable?: boolean
  loading?: boolean
  disabled?: boolean
  maxLength?: number
  showWordLimit?: boolean
  standaloneWordCounter?: boolean
  defaultActions?: DefaultActions
  stopText?: string
  nativeSpeechConfig?: SpeechConfig
  autoReplace?: boolean
  initialValue?: string
  valueFormat?: 'html' | 'text'
  templateContent?: boolean
  mentionContent?: boolean
  stopOnSpeechEnd?: boolean
  asyncSpeechStop?: boolean
  legacySpeechStop?: 'void' | 'promise'
  switchDraftOnInput?: boolean
  aliyunSpeech?: boolean
  deferSpeechStart?: boolean
  rejectFirstVoiceTransaction?: boolean
  replaceDraftInAppendTransaction?: boolean
  rejectUpdate?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  clearable: true,
  loading: false,
  disabled: false,
  showWordLimit: true,
})

const value = ref(props.initialValue ?? '')
const autoReplace = ref(props.autoReplace ?? props.nativeSpeechConfig?.autoReplace)
const baseExtensions = props.templateContent
  ? [
      Sender.Template.configure({
        items: props.initialValue
          ? undefined
          : ref<TemplateItem[]>([
              { type: 'text', content: '已有文字' },
              { type: 'block', content: '模板内容' },
            ]),
      }),
    ]
  : props.mentionContent
    ? [Sender.Mention.configure({ items: [] })]
    : []
const extensions = props.rejectFirstVoiceTransaction
  ? [
      ...baseExtensions,
      Extension.create({
        name: 'reject-first-voice-transaction',
        addProseMirrorPlugins() {
          let rejected = false
          return [
            new Plugin({
              filterTransaction(transaction) {
                if (!rejected && transaction.docChanged && transaction.doc.textContent.includes('hello')) {
                  rejected = true
                  return false
                }
                return true
              },
            }),
          ]
        },
      }),
    ]
  : baseExtensions
if (props.replaceDraftInAppendTransaction) {
  extensions.push(
    Extension.create({
      name: 'replace-draft-after-voice',
      addProseMirrorPlugins() {
        let replaced = false
        return [
          new Plugin({
            appendTransaction(_transactions, _oldState, newState) {
              if (replaced || !newState.doc.textContent.includes('第一句')) return null
              replaced = true
              const paragraph = newState.schema.nodes.paragraph.create(null, newState.schema.text('新的独立草稿'))
              return newState.tr.replaceWith(0, newState.doc.content.size, paragraph)
            },
          }),
        ]
      },
    }),
  )
}
const loading = ref(props.loading)
const disabled = ref(props.disabled)
const defaultActions = ref<DefaultActions | undefined>(props.defaultActions)
const submitCount = ref(0)
const submittedText = ref('')
const clearCount = ref(0)
const modelEvents = ref<(['update:modelValue', string] | ['clear'])[]>([])
const cancelCount = ref(0)
const selectedFiles = ref<string[]>([])
const uploadError = ref('')
const uploadErrorDetails = ref('')
const lastUpdate = ref<string>()
const fileInputClickCount = ref(0)
const voiceEvents = ref<string[]>([])
const voiceIntercepted = ref(false)
const autoInsert = ref(true)
const voiceMounted = ref(true)
const voice = ref<InstanceType<typeof VoiceButton>>()
const sender = ref<InstanceType<typeof Sender>>()
let switchedDraft = false
let activeSpeechCallbacks: SpeechCallbacks | undefined
let previousSpeechCallbacks: SpeechCallbacks | undefined
let finishSpeechStop: (() => void) | undefined

const PropIcon = defineComponent({
  setup() {
    return () => h('span', { 'data-testid': 'prop-icon' }, 'prop-icon')
  },
})

const SlotIcon = defineComponent({
  setup() {
    return () => h('span', { 'data-testid': 'slot-icon' }, 'slot-icon')
  },
})

const fakeSpeechHandler: SpeechHandler = {
  isSupported: () => true,
  start: (callbacks) => {
    previousSpeechCallbacks = activeSpeechCallbacks
    activeSpeechCallbacks = callbacks
    if (!props.deferSpeechStart) callbacks.onStart()
  },
  stop: () => {
    if (props.legacySpeechStop) {
      const callbacks = activeSpeechCallbacks
      finishSpeechStop = () => {
        finishSpeechStop = undefined
        callbacks?.onFinal('最后一句')
        callbacks?.onEnd()
      }
      return props.legacySpeechStop === 'promise' ? Promise.resolve() : undefined
    }
    if (props.asyncSpeechStop) {
      const callbacks = activeSpeechCallbacks
      return new Promise<void>((resolve) => {
        finishSpeechStop = () => {
          finishSpeechStop = undefined
          callbacks?.onFinal('最后一句')
          callbacks?.onEnd()
          resolve()
        }
      })
    }
  },
}

const emitStaleSpeech = (callbacks?: SpeechCallbacks) => {
  callbacks?.onInterim('过期')
  callbacks?.onFinal('过期')
  callbacks?.onEnd()
}

const aliyunSpeechHandler = props.aliyunSpeech ? new AliyunSpeechHandler() : undefined
const speechConfig = computed(() => ({
  ...(props.nativeSpeechConfig ?? { customHandler: props.aliyunSpeech ? aliyunSpeechHandler : fakeSpeechHandler }),
  autoReplace: autoReplace.value,
}))

const onVoiceButtonClick = (_isRecording: boolean, preventDefault: () => void) => {
  if (voiceIntercepted.value) preventDefault()
}

const handleSubmit = (text: string, ..._args: [StructuredData?, SenderSubmitExtra?]) => {
  submitCount.value += 1
  submittedText.value = text
}

function updateModel(text: string) {
  modelEvents.value.push(['update:modelValue', text])
  lastUpdate.value = text
  if (!props.rejectUpdate) value.value = text
}

function recordClear() {
  modelEvents.value.push(['clear'])
  clearCount.value++
}

function recordUploadError(error: Error, files?: File[]) {
  uploadError.value = error.message
  uploadErrorDetails.value = JSON.stringify({
    isError: error instanceof Error,
    files: files?.map((file) => ({ name: file.name, isFile: file instanceof File })) ?? null,
  })
}

const recordVoice = (event: string) => {
  voiceEvents.value = [...voiceEvents.value, event]
}

const handleSpeechEnd = () => {
  recordVoice('end')
  if (props.stopOnSpeechEnd) voice.value?.stop()
}

const handleInput = () => {
  if (props.switchDraftOnInput && !switchedDraft) {
    switchedDraft = true
    sender.value?.setContent('新草稿')
  }
}

const handleDocumentClick = (event: Event) => {
  if ((event.target as HTMLInputElement | null)?.type === 'file') {
    fileInputClickCount.value += 1
  }
}

const toggleSubmitDisabled = () => {
  defaultActions.value = {
    ...defaultActions.value,
    submit: {
      ...defaultActions.value?.submit,
      disabled: !defaultActions.value?.submit?.disabled,
    },
  }
}

onMounted(() => document.addEventListener('click', handleDocumentClick, true))
onBeforeUnmount(() => document.removeEventListener('click', handleDocumentClick, true))
</script>

<template>
  <main>
    <div class="fixture-controls">
      <button data-testid="toggle-loading" type="button" @click="loading = !loading">loading</button>
      <button data-testid="toggle-disabled" type="button" @click="disabled = !disabled">disabled</button>
      <button data-testid="toggle-submit-disabled" type="button" @click="toggleSubmitDisabled">submit disabled</button>
      <button data-testid="emit-voice-final" type="button" @click="activeSpeechCallbacks?.onFinal('语音结果')">
        voice final
      </button>
      <button data-testid="emit-voice-interim" type="button" @click="activeSpeechCallbacks?.onInterim('临时结果')">
        voice interim
      </button>
      <button data-testid="emit-voice-empty-final" type="button" @click="activeSpeechCallbacks?.onFinal('')">
        empty voice final
      </button>
      <button data-testid="start-voice" type="button" @click="voice?.start()">start voice</button>
      <button data-testid="begin-voice" type="button" @click="activeSpeechCallbacks?.onStart()">begin voice</button>
      <button data-testid="stop-voice" type="button" @click="voice?.stop()">stop voice</button>
      <button data-testid="finish-voice-stop" type="button" @click="finishSpeechStop?.()">finish voice stop</button>
      <button data-testid="error-voice" type="button" @click="activeSpeechCallbacks?.onError(new Error('network'))">
        voice error
      </button>
      <button
        data-testid="emit-stale-voice"
        type="button"
        @click="emitStaleSpeech(previousSpeechCallbacks ?? activeSpeechCallbacks)"
      >
        stale voice callbacks
      </button>
      <button data-testid="switch-draft" type="button" @click="value = '新草稿'">switch draft</button>
      <button data-testid="toggle-voice-intercept" type="button" @click="voiceIntercepted = !voiceIntercepted">
        voice intercept
      </button>
      <button data-testid="toggle-auto-insert" type="button" @click="autoInsert = !autoInsert">auto insert</button>
      <button data-testid="toggle-auto-replace" type="button" @click="autoReplace = !autoReplace">auto replace</button>
      <button data-testid="toggle-voice-mounted" type="button" @click="voiceMounted = !voiceMounted">
        voice mounted
      </button>
    </div>
    <output data-testid="submit-count">{{ submitCount }}</output>
    <output data-testid="submitted-text">{{ submittedText }}</output>
    <output data-testid="clear-count">{{ clearCount }}</output>
    <output data-testid="cancel-count">{{ cancelCount }}</output>
    <output data-testid="selected-files">{{ JSON.stringify(selectedFiles) }}</output>
    <output data-testid="upload-error">{{ uploadError }}</output>
    <output data-testid="upload-error-details">{{ uploadErrorDetails }}</output>
    <output data-testid="file-input-click-count">{{ fileInputClickCount }}</output>
    <output data-testid="voice-events">{{ JSON.stringify(voiceEvents) }}</output>
    <output data-testid="model-value">{{ value }}</output>
    <output data-testid="last-update">{{ JSON.stringify(lastUpdate) }}</output>
    <output data-testid="model-events">{{ JSON.stringify(modelEvents) }}</output>

    <Sender
      ref="sender"
      data-testid="sender-root"
      :model-value="value"
      :value-format="props.valueFormat"
      mode="single"
      :clearable="props.clearable"
      :loading="loading"
      :disabled="disabled"
      :max-length="props.maxLength"
      :show-word-limit="props.showWordLimit"
      :default-actions="defaultActions"
      :stop-text="props.stopText"
      :extensions="extensions"
      @update:model-value="updateModel"
      @submit="handleSubmit"
      @input="handleInput"
      @clear="recordClear"
      @cancel="cancelCount++"
    >
      <template #actions-inline>
        <WordCounter v-if="props.standaloneWordCounter" data-testid="standalone-word-counter" />
        <div data-testid="child-actions">
          <ActionButton
            data-testid="action-button-with-slot"
            :icon="PropIcon"
            :active="true"
            size="small"
            tooltip="动作提示"
            tooltip-placement="bottom"
          >
            <template #icon>
              <SlotIcon />
            </template>
          </ActionButton>
          <ActionButton data-testid="action-button-normal" :icon="PropIcon" size="normal" />
          <ActionButton data-testid="action-button-custom" :icon="PropIcon" size="40px" />
          <UploadButton
            data-testid="upload-button"
            accept="image/*,.txt"
            :multiple="true"
            :max-count="2"
            :max-size="1"
            @select="selectedFiles = $event.map((file) => file.name)"
            @error="recordUploadError"
          />
          <VoiceButton
            v-if="voiceMounted"
            ref="voice"
            data-testid="voice-button"
            :speech-config="speechConfig"
            :auto-insert="autoInsert"
            :on-button-click="onVoiceButtonClick"
            @speech-start="recordVoice('start')"
            @speech-interim="recordVoice(`interim:${$event}`)"
            @speech-final="recordVoice(`final:${$event}`)"
            @speech-end="handleSpeechEnd"
            @speech-error="recordVoice(`error:${$event.message}`)"
          />
        </div>
      </template>
    </Sender>
  </main>
</template>

<style scoped>
.fixture-controls,
[data-testid='child-actions'] {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
</style>
