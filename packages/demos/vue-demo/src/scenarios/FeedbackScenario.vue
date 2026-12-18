<script setup lang="ts">
import { ref } from 'vue'
import { TrFeedback, type FeedbackProps } from '@opentiny/tiny-robot'

const operationEvents = ref<string[]>([])
const actionEvents = ref<string[]>([])
const operations: FeedbackProps['operations'] = [
  { name: 'edit', label: '编辑' },
  { name: 'delete', label: '删除' },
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
  <section class="demo-card" data-testid="feedback-scenario">
    <h2>Feedback</h2>
    <button type="button" data-testid="feedback-outside">Outside control</button>
    <TrFeedback
      data-testid="feedback-component"
      :operations="operations"
      :operations-limit="1"
      :actions="actions"
      :actions-limit="1"
      :sources="sources"
      @operation="operationEvents.push($event)"
      @action="actionEvents.push($event)"
    />
    <output data-testid="feedback-operation-events">{{ operationEvents.join(',') }}</output>
    <output data-testid="feedback-action-events">{{ actionEvents.join(',') }}</output>
  </section>
</template>
