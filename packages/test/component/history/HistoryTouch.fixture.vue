<script setup lang="ts">
import { ref } from 'vue'
import { History, type HistoryItem } from '@opentiny/tiny-robot'

const props = defineProps<{ title: string }>()
const items = [
  { id: 'first', title: 'Other chat' },
  { id: 'target', title: props.title },
]
const changes = ref<string[]>([])
const record = (title: string, item: HistoryItem) => changes.value.push(`${item.id}:${title}`)
</script>

<template>
  <main>
    <History :data="items" selected="first" show-rename-controls @item-title-change="record" />
    <output>{{ changes.join(',') }}</output>
  </main>
</template>
