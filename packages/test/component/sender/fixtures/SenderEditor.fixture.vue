<script setup lang="ts">
import { computed, ref } from 'vue'
import { TrSender as Sender, type InputMode } from '@opentiny/tiny-robot'

interface Props {
  mode?: InputMode
  placeholder?: string
  autofocus?: boolean
  enterkeyhint?: 'enter' | 'done' | 'go' | 'next' | 'previous' | 'search' | 'send'
  extension?: 'template' | 'mention' | 'combined'
  defaultValue?: string
  valueFormat?: 'html' | 'text'
  maxLength?: number
}

const props = withDefaults(defineProps<Props>(), {
  mode: 'single',
  placeholder: '编辑器占位',
  autofocus: false,
  enterkeyhint: 'send',
})

const modelValue = ref(props.defaultValue ?? '')
const inputValue = ref('')
const submitted = ref('')
const submitArgCount = ref(0)
const content = ref('')
const extensions = [
  ...(['template', 'combined'].includes(props.extension ?? '') ? [Sender.Template.configure({ items: [] })] : []),
  ...(['mention', 'combined'].includes(props.extension ?? '')
    ? [Sender.mention([{ id: 'user-1', label: '张三', value: 'user-123' }], '#')]
    : []),
]
const currentPlaceholder = ref(props.placeholder)
const inputCount = ref(0)
const submitCount = ref(0)
const senderRef = ref<InstanceType<typeof Sender>>()
const selectedText = computed(() => {
  const state = senderRef.value?.editor?.state
  return state?.doc.textBetween(state.selection.from, state.selection.to, '\n') ?? ''
})

const handleInput = (value: string) => {
  inputCount.value += 1
  inputValue.value = value
}

const handleSubmit = (...args: [text: string, data?: unknown, extra?: unknown]) => {
  const [text, data] = args
  submitArgCount.value = args.length
  submitCount.value += 1
  submitted.value = JSON.stringify({ text, data })
}

const selectFieldMiddle = () => {
  const editor = senderRef.value?.editor
  editor?.state.doc.descendants((node, pos) => {
    if (node.type.name === 'templateBlock') {
      editor.commands.setTextSelection(pos + 2)
      editor.view.focus()
      return false
    }
  })
}
</script>

<template>
  <main>
    <output data-testid="input-count">{{ inputCount }}</output>
    <output data-testid="submit-count">{{ submitCount }}</output>
    <output data-testid="submit-arg-count">{{ submitArgCount }}</output>
    <output data-testid="model-value">{{ modelValue }}</output>
    <output data-testid="selected-text">{{ selectedText }}</output>
    <output data-testid="input-value">{{ inputValue }}</output>
    <output data-testid="submitted">{{ submitted }}</output>
    <output data-testid="content">{{ content }}</output>
    <button data-testid="read-content" @click="content = senderRef?.getContent() ?? ''">getContent</button>
    <button data-testid="submit" @click="senderRef?.submit()">submit</button>
    <button data-testid="delete-user-mention" @click="senderRef?.editor?.commands.deleteMention('user-1')">
      Delete user mention
    </button>
    <button data-testid="select-field-middle" @click="selectFieldMiddle">select field</button>
    <input data-testid="placeholder-input" v-model="currentPlaceholder" />
    <Sender
      ref="senderRef"
      data-testid="sender-root"
      v-model="modelValue"
      :value-format="props.valueFormat"
      :mode="props.mode"
      :placeholder="currentPlaceholder"
      :autofocus="props.autofocus"
      :enterkeyhint="props.enterkeyhint"
      :extensions="extensions"
      :max-length="props.maxLength"
      show-word-limit
      @input="handleInput"
      @submit="handleSubmit"
    />
  </main>
</template>
