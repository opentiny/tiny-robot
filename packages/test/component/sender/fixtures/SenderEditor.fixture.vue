<script setup lang="ts">
import { computed, ref } from 'vue'
import { TrSender as Sender, type InputMode } from '@opentiny/tiny-robot'

interface Props {
  mode?: InputMode
  placeholder?: string
  autofocus?: boolean
  enterkeyhint?: 'enter' | 'done' | 'go' | 'next' | 'previous' | 'search' | 'send'
}

const props = withDefaults(defineProps<Props>(), {
  mode: 'single',
  placeholder: '编辑器占位',
  autofocus: false,
  enterkeyhint: 'send',
})

const modelValue = ref('')
const currentPlaceholder = ref(props.placeholder)
const inputCount = ref(0)
const senderRef = ref<InstanceType<typeof Sender>>()
const selectedText = computed(() => {
  const state = senderRef.value?.editor?.state
  return state?.doc.textBetween(state.selection.from, state.selection.to, '\n') ?? ''
})

const handleInput = () => {
  inputCount.value += 1
}
</script>

<template>
  <main>
    <output data-testid="input-count">{{ inputCount }}</output>
    <output data-testid="model-value">{{ modelValue }}</output>
    <output data-testid="selected-text">{{ selectedText }}</output>
    <input data-testid="placeholder-input" v-model="currentPlaceholder" />
    <Sender
      ref="senderRef"
      data-testid="sender-root"
      v-model="modelValue"
      :mode="props.mode"
      :placeholder="currentPlaceholder"
      :autofocus="props.autofocus"
      :enterkeyhint="props.enterkeyhint"
      @input="handleInput"
    />
  </main>
</template>
