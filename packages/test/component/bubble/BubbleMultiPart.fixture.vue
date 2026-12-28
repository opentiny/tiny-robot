<script setup lang="ts">
import { Bubble } from '@opentiny/tiny-robot'
import { computed } from 'vue'

const props = defineProps<{ contentRenderMode: 'single' | 'split'; loading: boolean }>()
const content = computed(() =>
  ['A', 'B'].map((part) => ({ type: 'text', text: `${props.loading ? 'Draft' : 'Final'} ${part}` })),
)
</script>

<template>
  <Bubble
    role="assistant"
    v-bind="props"
    reasoning_content="Compare routes"
    :content="content"
    :tool_calls="[{ id: 'search', type: 'function', function: { name: 'search', arguments: '{}' } }]"
  />
</template>
