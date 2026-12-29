<script setup lang="ts">
import { ref } from 'vue'
// @ts-expect-error The built JavaScript subpath has no declaration file.
import { WebSpeechHandler } from '@opentiny/tiny-robot/dist/sender-actions/index.js'
import ExportedSpeechHook from './ExportedSpeechHook.fixture.vue'

const props = defineProps<{ concurrent?: boolean }>()
const handler = new WebSpeechHandler({})
const visible = ref([true, true])
</script>

<template>
  <button v-if="props.concurrent" type="button" data-testid="dispose-handler" @click="handler.dispose()">
    dispose
  </button>
  <div v-for="(_, index) in visible" :key="index" :data-testid="'owner-' + index">
    <button type="button" data-testid="unmount" @click="visible[index] = false">unmount</button>
    <ExportedSpeechHook v-if="visible[index]" recognition="custom" :handler="handler" />
  </div>
</template>
