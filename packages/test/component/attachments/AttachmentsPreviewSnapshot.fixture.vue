<script setup lang="ts">
import { h, nextTick, onBeforeUnmount, onMounted, ref, render } from 'vue'
import { TrAttachments, type Attachment } from '@opentiny/tiny-robot'

const host = ref<HTMLElement>()
const calls = ref<unknown[][]>([])
const original =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNQbDgBAAIvAWoJhXGmAAAAAElFTkSuQmCC'
const replacement =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAIAAAB7QOjdAAAAD0lEQVR4nGM4EaB4IkARAAnkAnMLQ1PDAAAAAElFTkSuQmCC'
const initialItems: Attachment[] = [{ id: 'image', name: 'original.png', url: original, status: 'success' }]
const replacementItems: Attachment[] = [{ id: 'image', name: 'replacement.png', url: replacement, status: 'success' }]
const actions = [
  {
    type: 'preview',
    label: 'Preview file',
    handler() {
      renderAttachments(replacementItems)
    },
  },
]

function preview(event: MouseEvent, file: Attachment) {
  calls.value.push(['preview', file.id, file.name, event.defaultPrevented])
}

function renderAttachments(items: Attachment[]) {
  render(
    h(TrAttachments, {
      items,
      variant: 'card',
      actions,
      onPreview: preview,
    }),
    host.value!,
  )
}

onMounted(async () => {
  renderAttachments(initialItems)
  await nextTick()
})

onBeforeUnmount(() => render(null, host.value!))
</script>

<template>
  <main>
    <div ref="host" data-testid="attachment-host" />
    <output data-testid="calls">{{ JSON.stringify(calls) }}</output>
  </main>
</template>
