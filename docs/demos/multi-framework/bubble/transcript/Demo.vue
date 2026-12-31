<script setup lang="ts">
import { TrBubbleList, TrBubbleProvider, BubbleRenderers } from '@opentiny/tiny-robot'
import '@opentiny/tiny-robot-styles'

const messages = [
  { role: 'user', content: '请查一下周三的会议。' },
  { role: 'assistant', content: '上午有一次例会。', state: { error: '下午的日程加载失败。' } },
]
</script>

<template>
  <tr-bubble-provider :error-renderer="BubbleRenderers.Error">
    <tr-bubble-list :messages="messages" :role-configs="{ user: { placement: 'end' } }" />
  </tr-bubble-provider>
</template>
