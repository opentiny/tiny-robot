<script setup lang="ts">
import { computed, ref } from 'vue'
import { TrAttachments, type Attachment, type AttachmentListProps, type DisplayVariant } from '@opentiny/tiny-robot'

const props = defineProps<{
  variant?: DisplayVariant
  customActions?: boolean
  preventPreview?: boolean
  disabled?: boolean
}>()
const imageUrl =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNQbDgBAAIvAWoJhXGmAAAAAElFTkSuQmCC'
const secondImageUrl =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAIAAAB7QOjdAAAAD0lEQVR4nGM4EaB4IkARAAnkAnMLQ1PDAAAAAElFTkSuQmCC'
const items = ref<Attachment[]>([
  { id: 'first', name: 'first.png', url: imageUrl, status: 'success' },
  { id: 'second', name: 'second.png', url: secondImageUrl, status: 'success' },
  { id: 'uploading', name: 'uploading.png', url: imageUrl, status: 'uploading', message: 'Uploading image' },
  { id: 'failed', name: 'failed.png', url: imageUrl, status: 'error', message: 'Upload interrupted' },
])
const calls = ref<unknown[][]>([])
const actions: NonNullable<AttachmentListProps['actions']> = [
  {
    type: 'copy',
    label: 'Copy file',
    handler: (file) => calls.value.push(['handler', file.id, file.status]),
  },
  { type: 'preview', label: 'Preview file' },
]
const configuredActions = computed(() => (props.customActions ? actions : undefined))

function preview(event: MouseEvent, file: Attachment) {
  calls.value.push(['preview', event instanceof MouseEvent, event.type, file.id, file.status])
  if (props.preventPreview) event.preventDefault()
}

function action(payload: { action: (typeof actions)[number]; file: Attachment }) {
  calls.value.push([
    'action',
    payload.action.type,
    payload.action.label,
    payload.file.id,
    payload.file.status,
    payload.action === actions[0],
  ])
}

function toggleTextFile() {
  items.value = items.value.some((file) => file.id === 'notes')
    ? items.value.filter((file) => file.id !== 'notes')
    : [...items.value, { id: 'notes', name: 'notes.txt', url: 'data:text/plain,notes', status: 'success' }]
}

function finishUpload() {
  items.value = items.value.map((file) => (file.id === 'uploading' ? { ...file, status: 'success' } : file))
}
</script>

<template>
  <main>
    <div data-testid="attachment-host">
      <TrAttachments
        :items="items"
        :variant="variant"
        :actions="configuredActions"
        :disabled="disabled"
        @preview="preview"
        @action="action"
      />
    </div>
    <button type="button" @click="toggleTextFile">Toggle text file</button>
    <button type="button" @click="finishUpload">Finish image upload</button>
    <output data-testid="calls">{{ JSON.stringify(calls) }}</output>
  </main>
</template>
