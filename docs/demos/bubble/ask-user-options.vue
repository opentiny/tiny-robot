<script setup lang="ts">
import { ref } from 'vue'
import { TrAskUserOptions } from '@opentiny/tiny-robot'

const actions = [
  { value: 'allow-once', label: '允许本次执行', description: '仅允许执行当前脚本' },
  { value: 'reject', label: '拒绝执行' },
]
const decision = ref('')
</script>

<template>
  <tr-ask-user-options heading="是否允许执行此脚本？" mode="action" :options="actions" @select="decision = $event">
    <template #context><code>generate_report</code></template>
  </tr-ask-user-options>
  <p v-if="decision" role="status">
    收到的操作值为 <code>{{ decision }}</code>
  </p>
</template>
