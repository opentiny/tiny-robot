<script setup lang="ts">
import { ref } from 'vue'
import { TrSender as Sender } from '@opentiny/tiny-robot'

const props = defineProps<{
  initialValue?: string
  normalizeCrLf?: boolean
}>()

const content = ref(props.initialValue ?? 'nihao')

function updateContent(value: string) {
  content.value = props.normalizeCrLf ? value.replace(/\n/g, '\r\n') : value
}
</script>

<template>
  <div>
    <Sender :model-value="content" @update:model-value="updateContent" />
    <input v-model="content" data-testid="model" />
    <output data-testid="model-value">{{ content }}</output>
  </div>
</template>
