<script setup lang="ts">
import { ref } from 'vue'
import { TrSender as Sender } from '@opentiny/tiny-robot'

const props = defineProps<{
  modelValue?: string
  defaultValue?: string
  maxLength?: number
  mention?: boolean
  normalizeCrLf?: boolean
}>()

const content = ref(props.modelValue ?? '')
const submitted = ref('')
const sender = ref<InstanceType<typeof Sender> | null>(null)
const extensions = props.mention ? [Sender.mention([])] : []

function updateContent(value: string) {
  content.value = props.normalizeCrLf ? value.replace(/\n/g, '\r\n') : value
}

function submit() {
  sender.value?.submit()
}

function readContent() {
  content.value = sender.value?.getContent() ?? ''
}

function setExternalContent() {
  content.value = 'a\n\n\nb'
}

function setExternalHtml() {
  content.value = '<p>second</p>'
}

function setCaretAtStart() {
  const editor = sender.value?.editor
  editor?.commands.setTextSelection(1)
  editor?.commands.focus()
}
</script>

<template>
  <div>
    <Sender
      ref="sender"
      :model-value="props.defaultValue === undefined ? content : undefined"
      :default-value="props.defaultValue"
      :extensions="extensions"
      :max-length="props.maxLength"
      mode="multiple"
      @update:model-value="updateContent"
      @submit="(text) => (submitted = text)"
    />
    <output data-testid="model">{{ content }}</output>
    <output data-testid="submitted">{{ submitted }}</output>
    <button data-testid="submit" type="button" @click="submit">Submit</button>
    <button data-testid="read" type="button" @click="readContent">Read</button>
    <button data-testid="set-external" type="button" @click="setExternalContent">Set external value</button>
    <button data-testid="set-external-html" type="button" @click="setExternalHtml">Set external HTML</button>
    <button data-testid="set-caret-start" type="button" @click="setCaretAtStart">Set caret at start</button>
  </div>
</template>
