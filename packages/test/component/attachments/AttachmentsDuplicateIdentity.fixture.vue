<script setup lang="ts">
import { ref } from 'vue'
import { TrAttachments, type Attachment } from '@opentiny/tiny-robot'

const url =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNQbDgBAAIvAWoJhXGmAAAAAElFTkSuQmCC'
const duplicate: Attachment = { name: 'same.png', url }
const items = ref<Attachment[]>([{ ...duplicate }, { ...duplicate }])

function removeFirstAndRecreateSurvivor() {
  items.value = [{ ...items.value[1] }]
}
</script>

<template>
  <main>
    <TrAttachments v-model:items="items" />
    <button type="button" @click="removeFirstAndRecreateSurvivor">Remove first and recreate survivor</button>
  </main>
</template>
