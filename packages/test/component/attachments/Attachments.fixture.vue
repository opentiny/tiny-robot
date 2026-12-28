<script setup lang="ts">
import { ref } from 'vue'
import { TrAttachments, type Attachment } from '@opentiny/tiny-robot'

const props = defineProps<{ narrow?: boolean; rejectRemoval?: boolean }>()

const report: Attachment & { hostMetadata: string } = {
  id: 'report',
  url: '/report.pdf',
  status: 'error',
  message: 'Upload interrupted',
  hostMetadata: 'report metadata',
}
const notes: Attachment & { hostMetadata: string } = {
  id: 'notes',
  url: '/notes.txt',
  status: 'success',
  hostMetadata: 'notes metadata',
}
const items = ref<Attachment[]>([report, notes])
const narrowItems: Attachment[] = [
  notes,
  { id: 'archive', url: '/quarterly-accounting-archive-with-a-long-filename.txt', status: 'success' },
  report,
]
const disabled = ref(false)
const calls = ref<unknown[][]>([])
const callbackFiles = ref<Attachment[]>([])

const retry: NonNullable<InstanceType<typeof TrAttachments>['$props']['onRetry']> = (file) => {
  callbackFiles.value.push(file)
  calls.value.push(['retry', file.id, file.status, file.message])
}

function download(event: MouseEvent, file: Attachment) {
  event.preventDefault()
  callbackFiles.value.push(file)
  calls.value.push(['download', event instanceof MouseEvent, event.type, file.id, file.status])
}

function remove(file: Attachment) {
  callbackFiles.value.push(file)
  calls.value.push(['remove', file.id])
}

function updateItems(remaining: Attachment[]) {
  callbackFiles.value.push(...remaining)
  calls.value.push(['update:items', remaining.map(({ id }) => id)])
  items.value = props.rejectRemoval ? [report, ...remaining.filter((file) => file.id !== report.id)] : remaining
}

function restoreDisabled() {
  items.value = [report, notes]
  disabled.value = true
}

function markUploaded() {
  items.value = items.value.map((file) => (file.id === report.id ? { ...file, status: 'success', message: '' } : file))
}
</script>

<template>
  <main>
    <div data-testid="attachment-host" :style="narrow ? { width: '320px' } : undefined">
      <TrAttachments
        :items="narrow ? narrowItems : items"
        :wrap="!narrow"
        :disabled="disabled"
        variant="card"
        @retry="retry"
        @download="download"
        @remove="remove"
        @update:items="updateItems"
      />
    </div>
    <button type="button" @click="markUploaded">Mark report uploaded</button>
    <button type="button" @click="items = []">Clear attachments</button>
    <button type="button" @click="restoreDisabled">Restore disabled attachments</button>
    <output data-testid="calls">{{ JSON.stringify(calls) }}</output>
    <output hidden data-testid="callback-files">{{ JSON.stringify(callbackFiles) }}</output>
  </main>
</template>
