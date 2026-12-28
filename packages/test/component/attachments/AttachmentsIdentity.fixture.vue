<script setup lang="ts">
import { ref } from 'vue'
import { TrAttachments, type Attachment } from '@opentiny/tiny-robot'

const url =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNQbDgBAAIvAWoJhXGmAAAAAElFTkSuQmCC'
const items = ref<Attachment[]>([
  { name: 'one.png', url },
  { name: 'two.png', url },
  { id: 'host', name: 'host.png', url },
])

function assignId() {
  items.value = items.value.map((file, index) => (index === 0 ? { ...file, id: 'assigned' } : file))
}
</script>

<template>
  <main>
    <TrAttachments v-model:items="items" />
    <button type="button" @click="items[0].status = 'error'">Fail first</button>
    <button type="button" @click="assignId">Assign ID</button>
    <button type="button" @click="items = items.map((file) => ({ ...file }))">Refresh</button>
    <button type="button" @click="items = items.filter((file) => file.name !== 'one.png')">Remove first</button>
    <button type="button" @click="items = items.slice(1).map((file) => ({ ...file, name: 'renamed-' + file.name }))">
      Remove and rename
    </button>
  </main>
</template>
