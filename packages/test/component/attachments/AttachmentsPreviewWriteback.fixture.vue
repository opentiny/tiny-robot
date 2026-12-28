<script setup lang="ts">
import { ref } from 'vue'
import { TrAttachments, type Attachment, type AttachmentListProps } from '@opentiny/tiny-robot'

const props = defineProps<{ clearFrom: 'handler' | 'listener' }>()
const imageUrl =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNQbDgBAAIvAWoJhXGmAAAAAElFTkSuQmCC'
const items = ref<Attachment[]>([
  { id: 'first', name: 'first.png', url: imageUrl },
  { id: 'second', name: 'second.png', url: imageUrl },
])
const actions: NonNullable<AttachmentListProps['actions']> = [
  {
    type: 'preview',
    label: 'Preview file',
    handler() {
      if (props.clearFrom === 'handler') items.value = []
    },
  },
]

function preview() {
  if (props.clearFrom === 'listener') items.value = []
}
</script>

<template>
  <TrAttachments :items="items" :actions="actions" variant="card" @preview="preview" />
</template>
