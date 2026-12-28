<script setup lang="ts">
import { ref } from 'vue'
import { TrAskUserOptions } from '@opentiny/tiny-robot'

defineProps<{ disabled?: boolean; mode?: 'single' | 'multiple' | 'action' }>()
const selection = ref<string | string[]>()
const decisions = ref<string[]>([])
const options = [
  { value: 'once', label: '允许本次', description: '仅执行这一次' },
  { value: 'always', label: '始终允许', disabled: true },
  { value: 'reject', label: '拒绝' },
]
</script>

<template>
  <form @submit.prevent="decisions.push('submit')">
    <TrAskUserOptions
      v-model="selection"
      heading="是否允许执行此脚本？"
      :mode="mode ?? 'action'"
      :options="options"
      :disabled="disabled"
      @select="decisions.push($event)"
    />
    <output>{{ selection === undefined ? decisions.join(',') : JSON.stringify(selection) }}</output>
  </form>
</template>
