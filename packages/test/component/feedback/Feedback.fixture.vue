<script setup lang="ts">
import { ref } from 'vue'
import { Feedback, type FeedbackProps } from '@opentiny/tiny-robot'

const operationEvents = ref<string[]>([])
const actionEvents = ref<string[]>([])
const callbackEvents = ref<string[]>([])

const operations: FeedbackProps['operations'] = [
  { name: 'edit', label: '编辑', onClick: () => callbackEvents.value.push('edit') },
  { name: 'delete', label: '删除', onClick: () => callbackEvents.value.push('delete') },
]
const actions: FeedbackProps['actions'] = [
  { name: 'copy', label: '复制', icon: 'copy' },
  { name: 'refresh', label: '刷新', icon: 'refresh' },
]
const sources: FeedbackProps['sources'] = [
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
      @operation="operationEvents.push($event)"
      @action="actionEvents.push($event)"
    />
    <output data-testid="operation-events">{{ operationEvents.join(',') }}</output>
    <output data-testid="action-events">{{ actionEvents.join(',') }}</output>
    <output data-testid="callback-events">{{ callbackEvents.join(',') }}</output>
  </main>
</template>
