<script setup lang="ts">
import { h, ref } from 'vue'
import { Feedback, type FeedbackProps } from '@opentiny/tiny-robot'

const props = defineProps<{ limitedSources?: boolean; customCopy?: boolean }>()
const operationEvents = ref<string[]>([])
const actionEvents = ref<string[]>([])
const callbackEvents = ref<string[]>([])

const operations: FeedbackProps['operations'] = [
  { name: 'edit', label: '编辑', onClick: () => callbackEvents.value.push('edit') },
  { name: 'delete', label: '删除', onClick: () => callbackEvents.value.push('delete') },
]
const actions: FeedbackProps['actions'] = [
  {
    name: 'copy',
    label: '复制',
    icon: props.customCopy ? () => h('button', { type: 'button' }, '复制') : 'copy',
    onClick: () => callbackEvents.value.push('copy'),
  },
  { name: 'refresh', label: '刷新', icon: 'refresh', onClick: () => callbackEvents.value.push('refresh') },
]
const sources: FeedbackProps['sources'] = props.limitedSources
  ? Array.from({ length: 10 }, (_, i) => ({
      label: `Source ${i + 1}`,
      link: `https://example.com/${i + 1}`,
    }))
  : [
      { label: 'Source one', link: 'https://example.com/one' },
      { label: 'Source two', link: 'https://example.com/two' },
    ]
</script>

<template>
  <main>
    <button type="button" data-testid="outside-control">Outside control</button>
    <Feedback
      data-testid="feedback"
      :operations="operations"
      :operations-limit="1"
      :actions="actions"
      :actions-limit="1"
      :sources="sources"
      :sources-lines-limit="props.limitedSources ? 1 : undefined"
      @operation="operationEvents.push($event)"
      @action="actionEvents.push($event)"
    />
    <output data-testid="operation-events">{{ operationEvents.join(',') }}</output>
    <output data-testid="action-events">{{ actionEvents.join(',') }}</output>
    <output data-testid="callback-events">{{ callbackEvents.join(',') }}</output>
  </main>
</template>
