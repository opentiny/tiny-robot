<script setup lang="ts">
import { ref, watch } from 'vue'
import { TrSender as Sender } from '@opentiny/tiny-robot'

const props = defineProps<{
  withMention?: boolean
  initialValue?: string
  normalizeCrLf?: boolean
  restoreAfterOverride?: boolean
}>()
const content = ref<string | undefined>(
  props.withMention
    ? '<p><span data-mention data-id="model-sync-user" data-label="Model Sync User" data-value="model-sync-user"></span></p>'
    : (props.initialValue ?? 'nihao'),
)
const updateCount = ref(0)
const inputCount = ref(0)
const submitCount = ref(0)
const sender = ref<InstanceType<typeof Sender>>()
const extensions = props.withMention
  ? [Sender.mention([{ id: 'model-sync-user', label: 'Model Sync User', value: 'model-sync-user' }])]
  : []

let valueToRestore: string | undefined
watch(
  content,
  () => {
    if (valueToRestore === undefined) return
    content.value = valueToRestore
    valueToRestore = undefined
  },
  { flush: 'post' },
)

function updateContent(value: string) {
  updateCount.value++
  if (props.restoreAfterOverride) {
    valueToRestore = value
    content.value = 'external'
    return
  }
  content.value = props.normalizeCrLf ? value.replace(/\n/g, '\r\n') : value
}
</script>

<template>
  <div>
    <Sender
      ref="sender"
      :model-value="content"
      :value-format="props.withMention ? 'html' : 'text'"
      :extensions="extensions"
      @update:model-value="updateContent"
      @input="inputCount++"
      @submit="submitCount++"
    />
    <input v-model="content" data-testid="model" />
    <button type="button" data-testid="clear-model-to-undefined" @click="content = undefined">clear model</button>
    <output data-testid="model-value">{{ content }}</output>
    <output data-testid="update-count">{{ updateCount }}</output>
    <output data-testid="input-count">{{ inputCount }}</output>
    <output data-testid="submit-count">{{ submitCount }}</output>
    <output v-if="props.withMention" data-testid="editor-selection">{{ sender?.editor?.state.selection.from }}</output>
  </div>
</template>
