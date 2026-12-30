<script setup lang="ts">
import { History, type HistoryData, type HistoryItem } from '@opentiny/tiny-robot'
import { computed, ref } from 'vue'

const props = defineProps<{
  targetGroup?: 'Today' | 'Earlier'
}>()

const data = computed<HistoryData<HistoryItem>>(() => {
  if (!props.targetGroup) {
    return [{ id: 'target', title: 'Target' }]
  }

  return [
    {
      group: 'Today',
      items:
        props.targetGroup === 'Today'
          ? [{ id: 'target', title: 'Target' }]
          : [{ id: 'today-other', title: 'Today Other' }],
    },
    {
      group: 'Earlier',
      items:
        props.targetGroup === 'Earlier'
          ? [{ id: 'target', title: 'Target' }]
          : [{ id: 'earlier-other', title: 'Earlier Other' }],
    },
  ]
})

const renames = ref<string[]>([])
</script>

<template>
  <History
    :data="data"
    show-rename-controls
    @item-title-change="(title, item) => renames.push(`${item.id}:${title}`)"
  />
  <output data-testid="renames">{{ JSON.stringify(renames) }}</output>
  <button>Outside</button>
</template>
