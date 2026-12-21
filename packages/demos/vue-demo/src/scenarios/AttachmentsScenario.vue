<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { TrAttachments, type Attachment } from '@opentiny/tiny-robot'

const props = defineProps<{ visual?: boolean }>()
const report = { id: 'report', url: '/report.pdf', status: 'error', message: 'Upload interrupted' } satisfies Attachment
const notes = { id: 'notes', url: '/notes.txt', status: 'success' } satisfies Attachment
const archive = {
  id: 'archive',
  url: '/quarterly-accounting-archive-with-a-long-filename.txt',
  status: 'success',
} satisfies Attachment
const visualItems: Attachment[] = [
  notes,
  { id: 'summary', url: '/summary.pdf', status: 'success' },
  { ...report, name: 'quarterly-accounting-report-with-a-long-filename.pdf' },
]
const items = shallowRef<Attachment[]>([report, notes])
const disabled = shallowRef(false)
const useNarrowList = shallowRef(false)
const narrow = computed(() => props.visual || useNarrowList.value)
const calls = shallowRef<unknown[][]>([])

function record(...args: unknown[]) {
  calls.value = [...calls.value, args]
}

function retry(file: Attachment) {
  record('retry', file.id)
  items.value = items.value.map((item) => (item.id === file.id ? { ...item, status: 'success', message: '' } : item))
}

function download(event: MouseEvent, file: Attachment) {
  event.preventDefault()
  record('download', file.id)
}

function updateItems(remaining: Attachment[]) {
  record(
    'update:items',
    remaining.map(({ id }) => id),
  )
  items.value = remaining
}

function restoreDisabled() {
  items.value = [report, notes]
  disabled.value = true
}

function showNarrowList() {
  useNarrowList.value = true
  items.value = [notes, archive, report]
}
</script>

<template>
  <section aria-label="Attachments">
    <div data-testid="attachment-host" :style="narrow ? { width: '320px', maxWidth: '100%' } : undefined">
      <TrAttachments
        :items="visual ? visualItems : items"
        :disabled="disabled"
        :wrap="!narrow"
        variant="card"
        @retry="retry"
        @download="download"
        @remove="(file) => record('remove', file.id)"
        @update:items="updateItems"
      />
    </div>
    <template v-if="!visual">
      <div class="demo-row">
        <button type="button" @click="items = []">Clear attachments</button>
        <button type="button" @click="restoreDisabled">Restore disabled attachments</button>
        <button type="button" @click="showNarrowList">Show narrow list</button>
      </div>
      <output data-testid="attachment-calls">{{ JSON.stringify(calls) }}</output>
    </template>
  </section>
</template>
