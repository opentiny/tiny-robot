<script setup lang="ts">
import { reactive, ref } from 'vue'
import { Prompt, Prompts, type PromptProps } from '@opentiny/tiny-robot'

defineProps<{ standalone?: boolean }>()
const items: PromptProps[] = [
  { id: 'off', label: 'Unavailable', disabled: true },
  { id: 'on', label: 'Summarize', description: 'Create a summary' },
]
const list = reactive(items)
const events = ref<string[]>([])
const footerClicks = ref(0)
let captured: MouseEvent
function capture(event: MouseEvent) {
  captured = event
}
function record(event: MouseEvent, item?: PromptProps) {
  const origin = event instanceof MouseEvent && event === captured ? event.type : 'unexpected event'
  const id = item ? items.find((candidate) => candidate === item)?.id : 'standalone'
  events.value.push(`${origin}:${id}`)
}
</script>

<template>
  <main @click.capture="capture">
    <template v-if="standalone">
      <Prompt v-for="item in items" :key="item.id" v-bind="item" @click="record" />
    </template>
    <Prompts v-else :items="list" wrap item-style="width: 180px" @item-click="record">
      <template #footer>
        <button type="button" @click="footerClicks++">More ({{ footerClicks }})</button>
      </template>
    </Prompts>
    <output>{{ events.join(',') }}</output>
  </main>
</template>
