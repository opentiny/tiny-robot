<script setup lang="ts">
import { computed, defineComponent, h, onBeforeUnmount, onMounted, ref } from 'vue'
import {
  ActionButton,
  TrSender as Sender,
  UploadButton,
  VoiceButton,
  type DefaultActions,
  type SenderSubmitExtra,
  type SpeechCallbacks,
  type SpeechConfig,
  type SpeechHandler,
  type StructuredData,
  type TemplateItem,
} from '@opentiny/tiny-robot'

interface Props {
  clearable?: boolean
  loading?: boolean
  disabled?: boolean
  maxLength?: number
  showWordLimit?: boolean
  defaultActions?: DefaultActions
  stopText?: string
  nativeSpeechConfig?: SpeechConfig
  autoReplace?: boolean
  initialValue?: string
  templateContent?: boolean
  mentionContent?: boolean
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
const extensions = props.templateContent
  ? [
      Sender.Template.configure({
        items: ref<TemplateItem[]>([
          { type: 'text', content: '已有文字' },
          { type: 'block', content: '模板内容' },
        ]),
      }),
    ]
  : props.mentionContent
    ? [Sender.Mention.configure({ items: [] })]
    : []
const loading = ref(props.loading)
const disabled = ref(props.disabled)
const defaultActions = ref<DefaultActions | undefined>(props.defaultActions)
const submitCount = ref(0)
const clearCount = ref(0)
const modelEvents = ref<(['update:modelValue', string] | ['clear'])[]>([])
const cancelCount = ref(0)
const selectedFiles = ref<string[]>([])
const uploadError = ref('')
const uploadErrorDetails = ref('')
const voiceRef = ref<InstanceType<typeof VoiceButton>>()
const lastUpdate = ref<string>()
const fileInputClickCount = ref(0)
const voiceEvents = ref<string[]>([])
const voiceIntercepted = ref(false)
const autoInsert = ref(true)
const voiceMounted = ref(true)
let activeSpeechCallbacks: SpeechCallbacks | undefined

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
    activeSpeechCallbacks = callbacks
    callbacks.onStart()
  },
  stop: () => undefined,
}

const speechConfig = computed(() => ({
  ...(props.nativeSpeechConfig ?? { customHandler: fakeSpeechHandler }),
  autoReplace: autoReplace.value,
}))

const onVoiceButtonClick = (_isRecording: boolean, preventDefault: () => void) => {
  if (voiceIntercepted.value) preventDefault()
}

const handleSubmit = (..._args: [string, StructuredData?, SenderSubmitExtra?]) => {
  submitCount.value += 1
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
      <button data-testid="toggle-voice-intercept" type="button" @click="voiceIntercepted = !voiceIntercepted">
        voice intercept
      </button>
      <button data-testid="toggle-auto-insert" type="button" @click="autoInsert = !autoInsert">auto insert</button>
      <button data-testid="toggle-auto-replace" type="button" @click="autoReplace = !autoReplace">auto replace</button>
      <button data-testid="toggle-voice-mounted" type="button" @click="voiceMounted = !voiceMounted">
        voice mounted
      </button>
      <button data-testid="start-voice" type="button" @click="voiceRef?.start()">start voice</button>
    </div>
    <output data-testid="submit-count">{{ submitCount }}</output>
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
      data-testid="sender-root"
      :model-value="value"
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
      @clear="recordClear"
      @cancel="cancelCount++"
    >
      <template #actions-inline>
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
            ref="voiceRef"
            data-testid="voice-button"
            :speech-config="speechConfig"
            :auto-insert="autoInsert"
            :on-button-click="onVoiceButtonClick"
            @speech-start="recordVoice('start')"
            @speech-interim="recordVoice(`interim:${$event}`)"
            @speech-final="recordVoice(`final:${$event}`)"
            @speech-end="recordVoice('end')"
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
