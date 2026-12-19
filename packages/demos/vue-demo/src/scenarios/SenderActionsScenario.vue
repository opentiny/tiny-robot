<script setup lang="ts">
import { reactive, shallowRef } from 'vue'
import { IconSparkles as BookmarkIcon } from '@opentiny/tiny-robot-svgs'
import {
  ActionButton,
  ClearButton,
  SubmitButton,
  TrAttachments,
  TrSender,
  UploadButton,
  VoiceButton,
  WordCounter,
  type Attachment,
  type SpeechCallbacks,
  type SpeechHandler,
} from '@opentiny/tiny-robot'

const actionDisabled = shallowRef(false)
const activations = shallowRef(0)
const value = shallowRef('')
const loading = shallowRef(false)
const mode = shallowRef<'single' | 'multiple'>('single')
const clearSettings = reactive({ clearable: true, disabled: false })
const attachments = shallowRef<Attachment[]>([])
const senderEvents = shallowRef<unknown[]>([])
const prepends = shallowRef(0)
const voiceValue = shallowRef('保留稿')
const voiceEvents = reactive<string[]>([])
const autoReplace = shallowRef(false)
const voicePart = shallowRef(0)
const uploads = shallowRef([new File(['old'], 'old.txt')])
const selections = shallowRef<{ name: string; size: number; isFile: boolean }[][]>([])
let currentSpeech: SpeechCallbacks | undefined
const customHandler: SpeechHandler = {
  isSupported: () => true,
  start(callbacks) {
    currentSpeech = callbacks
    voicePart.value = 0
    callbacks.onStart()
  },
  stop() {
    currentSpeech = undefined
  },
}

function attachFile() {
  attachments.value = [{ id: 'action-file', rawFile: new File(['note'], 'note.txt') }]
}

function record(event: string, ...args: unknown[]) {
  senderEvents.value = [...senderEvents.value, [event, ...args]]
}

function updateDraft(text: string) {
  value.value = text
  record('update', text)
}

function select(files: File[]) {
  selections.value = [
    ...selections.value,
    files.map((file) => ({ name: file.name, size: file.size, isFile: file instanceof File })),
  ]
  uploads.value = [...new Map([...uploads.value, ...files].map((file) => [file.name, file])).values()]
}

function endSpeech(error?: Error) {
  const callbacks = currentSpeech
  currentSpeech = undefined
  if (error) callbacks?.onError(error)
  else callbacks?.onEnd()
}
</script>

<template>
  <div>
    <section aria-label="Action button">
      <button type="button" @click="actionDisabled = !actionDisabled">Toggle action disabled</button>
      <ActionButton aria-label="Bookmark" :icon="BookmarkIcon" :disabled="actionDisabled" @click="activations++">
        <template #icon><span aria-hidden="true">★</span></template>
      </ActionButton>
      <button type="button">After action</button>
      <output data-testid="activations">{{ activations }}</output>
    </section>
    <section aria-label="Submit and clear">
      <button type="button" @click="attachFile">Attach file</button>
      <button type="button" @click="loading = !loading">Toggle loading</button>
      <button type="button" @click="value = '保留稿'">Set draft</button>
      <button type="button" @click="clearSettings.clearable = !clearSettings.clearable">Toggle clearable</button>
      <button type="button" @click="clearSettings.disabled = !clearSettings.disabled">Toggle clear disabled</button>
      <TrSender
        :model-value="value"
        :loading="loading"
        :clearable="clearSettings.clearable"
        :default-actions="{ clear: { disabled: clearSettings.disabled } }"
        :max-length="2"
        show-word-limit
        stop-text="Stop"
        @update:model-value="updateDraft"
        @submit="record('submit', $event)"
        @cancel="record('cancel')"
        @clear="record('clear')"
      >
        <template #header><TrAttachments v-model:items="attachments" variant="card" /></template>
        <template #actions-inline>
          <SubmitButton role="button" :aria-label="loading ? 'Stop request' : 'Submit draft'" />
          <ClearButton aria-label="Clear draft" />
          <WordCounter data-testid="word-count" />
        </template>
      </TrSender>
      <output data-testid="sender-events">{{ JSON.stringify(senderEvents) }}</output>
    </section>
    <section aria-label="Default actions">
      <button type="button" @click="mode = mode === 'single' ? 'multiple' : 'single'">Switch default layout</button>
      <button type="button" @click="loading = !loading">Toggle default loading</button>
      <TrSender
        data-testid="default-sender"
        :mode="mode"
        :loading="loading"
        :default-actions="{ submit: { tooltip: 'Send default' } }"
        clearable
        stop-text="Stop default"
        @submit="record('default-submit', $event)"
        @cancel="record('default-cancel')"
      >
        <template #footer>Multiple layout footer</template>
        <template #actions-inline>
          <button type="button" @click="prepends++">Prepend action</button>
        </template>
      </TrSender>
      <output data-testid="prepends">{{ prepends }}</output>
    </section>
    <section aria-label="Upload action">
      <TrSender>
        <template #actions-inline><UploadButton aria-label="Choose file" @select="select" /></template>
      </TrSender>
      <output data-testid="uploaded-files">{{ JSON.stringify(uploads.map((file) => file.name)) }}</output>
      <output data-testid="selections">{{ JSON.stringify(selections) }}</output>
    </section>
    <section aria-label="Voice action">
      <button type="button" @click="autoReplace = true">Enable voice replacement</button>
      <button type="button" @click="endSpeech(new Error('not-allowed'))">Deny microphone</button>
      <button type="button" @click="currentSpeech?.onFinal(voicePart++ === 0 ? '语音' : '转写')">
        Send speech fragment
      </button>
      <button type="button" @click="endSpeech()">End speech</button>
      <TrSender v-model="voiceValue" @submit="(...args) => voiceEvents.push('submit:' + args[0])">
        <template #actions-inline>
          <div role="group" aria-label="Record voice">
            <VoiceButton
              :speech-config="{ customHandler, autoReplace }"
              @speech-start="voiceEvents.push('start')"
              @speech-error="voiceEvents.push('error:' + $event.message)"
              @speech-final="voiceEvents.push('final:' + $event)"
              @speech-end="voiceEvents.push('end')"
            >
              <template #recording-overlay="{ isRecording }"><span v-if="isRecording">Recording voice</span></template>
            </VoiceButton>
          </div>
        </template>
      </TrSender>
      <output data-testid="voice-events">{{ JSON.stringify(voiceEvents) }}</output>
    </section>
  </div>
</template>
