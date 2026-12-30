<script setup lang="ts">
import { Prompt, Prompts, type PromptProps } from '@opentiny/tiny-robot'
import { h, ref } from 'vue'

defineProps<{ list?: boolean }>()
const items: PromptProps[] = [
  { id: 'disabled', label: 'Disabled', disabled: true },
  { id: 'enabled', label: 'Enabled' },
]
const records = ref<string[]>([])
const footerCount = ref(0)
const childCount = ref(0)
let originalEvent: Event | undefined
const capture = (event: Event) => {
  originalEvent = event
}
const record = (event: MouseEvent, item?: PromptProps) => {
  records.value.push(`${event.type}:${event === originalEvent}:${event instanceof MouseEvent}:${item === items[1]}`)
}
const badge = h('button', { onClick: () => childCount.value++ }, 'Child action')
</script>

<template>
  <div @click.capture="capture">
    <Prompts v-if="list" :items="items" @item-click="record">
      <template #footer>
        <button @click="footerCount++">Footer</button>
      </template>
    </Prompts>
    <template v-else>
      <Prompt label="Enabled" @click="record" />
      <Prompt label="Disabled" disabled @click="record" />
      <Prompt label="With child" :badge="badge" @click="record" />
    </template>
  </div>
  <output data-testid="records">{{ JSON.stringify(records) }}</output>
  <output data-testid="footer">{{ footerCount }}</output>
  <output data-testid="child">{{ childCount }}</output>
</template>
