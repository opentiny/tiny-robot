<script setup lang="ts">
import { shallowRef, ref } from 'vue'
import { TrSender as Sender } from '@opentiny/tiny-robot'

const props = defineProps<{
  template?: boolean
  initialHtml?: string
  modelValue?: string
  maxLength?: number
  mode?: 'single' | 'multiple'
}>()
const submitted = shallowRef('')
const modelValue = ref(props.modelValue ?? '')
const sender = ref<InstanceType<typeof Sender> | null>(null)
const extensions = [
  ...(props.template === false ? [] : [Sender.Template.configure({ items: [] })]),
  Sender.mention([{ id: 'user-1', label: '张三', value: 'user-123' }]),
]

function handleSubmit(text: string, data?: unknown) {
  submitted.value = JSON.stringify({ text, data })
}

function handleModelUpdate(value: string) {
  modelValue.value = value
}

function setInitialHtml() {
  sender.value?.setContent(props.initialHtml ?? '')
}
</script>

<template>
  <div>
    <Sender
      ref="sender"
      :model-value="modelValue"
      :extensions="extensions"
      :max-length="props.maxLength"
      :mode="props.mode"
      show-word-limit
      @update:model-value="handleModelUpdate"
      @submit="handleSubmit"
    />
    <output data-testid="submit-output">{{ submitted }}</output>
    <button data-testid="set-initial-html" type="button" @click="setInitialHtml">Set initial HTML</button>
  </div>
</template>
