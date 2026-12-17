<script setup lang="ts">
import { ref } from 'vue'
import { TrFeedback, type FeedbackProps } from '@opentiny/tiny-robot'

const events = ref<string[]>([])
const operations: FeedbackProps['operations'] = [
  { name: 'primary', label: 'Primary' },
  { name: 'overflow', label: 'Overflow' },
]
</script>

<template>
  <section class="demo-card" data-testid="action-group-scenario">
    <h2>ActionGroup</h2>
    <TrFeedback :operations="operations" :operations-limit="1" @operation="events.push($event)" />
    <output data-testid="action-group-events">{{ events.join(',') }}</output>
  </section>
</template>
