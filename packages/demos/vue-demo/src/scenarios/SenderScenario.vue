<script setup lang="ts">
import { reactive, shallowRef } from 'vue'
import {
  TrAttachments,
  TrSender,
  SubmitButton,
  type Attachment,
  type InputMode,
  type SenderSubmitExtra,
  type StructuredData,
  type TemplateItem,
} from '@opentiny/tiny-robot'

const mode = shallowRef<InputMode>('single')
const mounted = shallowRef(true)
const drafts = reactive({ A: '', B: '' })
const loading = shallowRef(false)
const files = shallowRef<Attachment[]>([])
const events = shallowRef<string[]>([])
const templateItems = shallowRef<TemplateItem[]>([])
const structured = new URLSearchParams(location.search).get('structured')
const extensions = [
  ...(structured === 'mention' || structured === 'mixed'
    ? [TrSender.mention([{ id: 'ada', label: 'Ada', value: 'engineer' }])]
    : []),
  ...(structured === 'template' || structured === 'mixed' ? [TrSender.template(templateItems)] : []),
  ...(structured === 'suggestion' ? [TrSender.suggestion([{ content: 'Java' }])] : []),
]

function record(instance: 'A' | 'B', event: string, ...args: unknown[]) {
  // Attachment removal can mutate the emitted list, so capture the receipt at emission.
  events.value = [...events.value, JSON.stringify({ instance, event, args })]
}

function submit(instance: 'A' | 'B', args: [string, StructuredData?, SenderSubmitExtra?]) {
  record(instance, 'submit', ...args)
}

function addAttachment() {
  files.value = [{ id: 'sender-note', name: 'note.txt', rawFile: new File(['note'], 'note.txt') }]
}

function applyTemplate() {
  templateItems.value = [
    { type: 'text', content: 'Use ' },
    { type: 'block', id: 'subject', content: 'notes' },
    { type: 'text', content: ' with ' },
    {
      type: 'select',
      id: 'model',
      content: '',
      placeholder: 'Choose model',
      options: [{ label: 'Fast model', value: 'fast' }],
    },
  ]
}
</script>

<template>
  <div>
    <button type="button" @click="mounted = !mounted">{{ mounted ? 'Unmount A' : 'Mount A' }}</button>
    <button type="button" @click="drafts.A = '最新草稿'">Set A draft</button>
    <button type="button" @click="loading = !loading">{{ loading ? 'Finish loading A' : 'Load A' }}</button>
    <button type="button" @click="mode = mode === 'single' ? 'multiple' : 'single'">
      {{ mode === 'single' ? 'Use multiple' : 'Use single' }}
    </button>
    <button type="button" @click="addAttachment">Attach to A</button>
    <button type="button" @click="applyTemplate">Apply template</button>
    <section v-if="mounted" aria-label="Sender A">
      <TrSender
        v-model="drafts.A"
        :mode="mode"
        :loading="loading"
        :extensions="extensions"
        submit-type="enter"
        stop-text="Stop A"
        :default-actions="{ submit: { disabled: false } }"
        @submit="(...args) => submit('A', args)"
        @cancel="record('A', 'cancel')"
        @input="record('A', 'input', $event)"
      >
        <template #header><TrAttachments v-model:items="files" variant="card" /></template>
        <template #actions-inline="{ hasContent, loading: busy, insert, focus, editor }">
          <output data-testid="inline-state">{{ hasContent }}|{{ busy }}</output>
          <button type="button" @click="insert('插入')">Insert A</button>
          <button type="button" @click="focus">Focus A</button>
          <button v-if="structured === 'mixed'" type="button" @click="editor?.commands.focusFirstTemplate()">
            Focus template A
          </button>
          <SubmitButton role="button" :aria-label="busy ? 'Cancel request A' : 'Submit A'" />
        </template>
        <template #footer="{ hasContent, replace }">
          <output data-testid="footer-state">{{ hasContent }}</output>
          <button type="button" @click="replace('替换')">Replace A</button>
        </template>
      </TrSender>
    </section>
    <section aria-label="Sender B">
      <TrSender v-model="drafts.B" submit-type="enter" @submit="(...args) => submit('B', args)" />
    </section>
    <output data-testid="attachments">{{ JSON.stringify(files.map((file) => file.id)) }}</output>
    <output data-testid="sender-events">[{{ events.join(',') }}]</output>
  </div>
</template>
