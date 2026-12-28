<script setup lang="ts">
import { ref } from 'vue'
// @ts-expect-error The built JavaScript subpath has no declaration file.
import { WebSpeechHandler } from '@opentiny/tiny-robot/dist/sender-actions/index.js'
import type { SpeechCallbacks } from '@opentiny/tiny-robot'
import ExportedSpeechHook from './ExportedSpeechHook.fixture.vue'

const props = defineProps<{ concurrent?: boolean; rebuilt?: boolean; wrappedStart?: boolean }>()
const pending: (() => void)[] = []
class AsyncSpeechHandler extends WebSpeechHandler {
  startedAt = 0
  constructor() {
    super({})
  }

  async start(callbacks: SpeechCallbacks) {
    await new Promise<void>((resolve) => pending.push(resolve))
    if (props.rebuilt) {
      const { onStart, onInterim, onFinal, onEnd, onError } = callbacks
      super.start({
        onStart: props.wrappedStart
          ? () => {
              this.startedAt = performance.now()
              onStart()
            }
          : onStart,
        onInterim,
        onFinal,
        onEnd,
        onError,
      })
    } else super.start({ ...callbacks, onFinal: (transcript: string) => callbacks.onFinal(transcript.trim()) })
  }
}
const handler = props.concurrent ? new AsyncSpeechHandler() : new WebSpeechHandler({})
const visible = ref([true, true])
</script>

<template>
  <button v-if="props.concurrent" type="button" data-testid="release-first" @click="pending[0]?.()">first</button>
  <button v-if="props.concurrent" type="button" data-testid="release-second" @click="pending[1]?.()">second</button>
  <button v-if="props.concurrent" type="button" data-testid="release-third" @click="pending[2]?.()">third</button>
  <div v-for="(_, index) in visible" :key="index" :data-testid="'owner-' + index">
    <button type="button" data-testid="unmount" @click="visible[index] = false">unmount</button>
    <ExportedSpeechHook v-if="visible[index]" recognition="custom" :handler="handler" />
  </div>
</template>
