<script setup lang="ts">
import { BubbleList, type BubbleMessage } from '@opentiny/tiny-robot'
import { computed, ref } from 'vue'

const history: BubbleMessage[] = Array.from({ length: 20 }, (_, index) => ({
  role: index % 2 ? 'assistant' : 'user',
  content: '历史消息 ' + (index + 1),
}))
const showImage = ref(false)
const answer = ref('项目进度')
const messages = computed<BubbleMessage[]>(() => [
  ...history,
  { role: 'user', content: '请展示里程碑' },
  {
    role: 'assistant',
    content: [
      ...(showImage.value ? [{ type: 'image_url', image_url: '/timeline.svg', text: '项目时间线' }] : []),
      { type: 'text', text: answer.value },
    ],
  },
])
</script>

<template>
  <button @click="showImage = true">显示时间线</button>
  <button @click="answer += '\n设计\n开发\n交付'">继续生成</button>
  <BubbleList data-testid="conversation" auto-scroll :messages="messages" style="height: 320px; width: 420px" />
</template>
