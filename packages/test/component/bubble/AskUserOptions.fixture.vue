<script setup lang="ts">
import { ref } from 'vue'
import { TrAskUserOptions } from '@opentiny/tiny-robot'

defineProps<{ disabled?: boolean; mode?: 'single' | 'multiple' | 'action' }>()
const single = ref<string>()
const multiple = ref<string[]>([])
const decisions = ref<string[]>([])
const options = [
  { value: 'once', label: '允许本次', description: '仅执行这一次' },
  { value: 'always', label: '始终允许', disabled: true },
  { value: 'reject', label: '拒绝' },
]
</script>

<template>
  <form @submit.prevent="decisions.push('submit')">
    <template v-if="mode === 'single'">
      <h3 id="decision-title">选择操作</h3>
      <TrAskUserOptions v-model="single" :options="options" :disabled="disabled" aria-labelledby="decision-title">
        <template #default="{ groupName, disabled: groupDisabled }">
          <label>
            <input v-model="single" type="radio" :name="groupName" :disabled="groupDisabled" value="other" />
            其他
          </label>
        </template>
      </TrAskUserOptions>
    </template>
    <TrAskUserOptions
      v-else-if="mode === 'multiple'"
      v-model="multiple"
      mode="multiple"
      :options="options"
      :disabled="disabled"
    />
    <TrAskUserOptions
      v-else
      heading="是否允许执行此脚本？"
      mode="action"
      :options="options"
      :disabled="disabled"
      @select="decisions.push($event)"
    />
    <output>{{
      mode === 'single' ? JSON.stringify(single) : mode === 'multiple' ? JSON.stringify(multiple) : decisions.join(',')
    }}</output>
  </form>
</template>
