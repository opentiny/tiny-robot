<script setup lang="ts">
import { nextTick, ref } from 'vue'
// @ts-expect-error The built JavaScript subpath has no declaration file.
import { WebSpeechHandler } from '@opentiny/tiny-robot/dist/sender-actions/index.js'
import type { SpeechCallbacks, SpeechConfig, SpeechStartContext } from '@opentiny/tiny-robot'
import ExportedSpeechHook from './ExportedSpeechHook.fixture.vue'

type BuiltNativeHandler = {
  start(callbacks: SpeechCallbacks, context?: SpeechStartContext): Promise<void> | void
  stop(): Promise<void> | void
  isSupported(): boolean
  dispose(): void
}
const BuiltWebSpeechHandler: new (options: SpeechConfig) => BuiltNativeHandler = WebSpeechHandler

const props = defineProps<{
  concurrent?: boolean
  rebuilt?: boolean
  wrappedStart?: boolean
  wrappedCallbacks?: boolean
}>()
const pending: (() => void)[] = []
class AsyncSpeechHandler extends BuiltWebSpeechHandler {
  startedAt = 0
  constructor() {
    super({})
  }

  async start(callbacks: SpeechCallbacks, context?: SpeechStartContext) {
    await new Promise<void>((resolve) => pending.push(resolve))
    if (props.rebuilt) {
      const { onStart, onInterim, onFinal, onEnd, onError } = callbacks
      super.start(
        {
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
        },
        context,
      )
    } else if (props.wrappedCallbacks) {
      await nextTick()
      super.start(
        {
          onStart: () => callbacks.onStart(),
          onInterim: (transcript: string) => callbacks.onInterim(transcript),
          onFinal: (transcript: string) => callbacks.onFinal(transcript.trim()),
          onEnd: (transcript?: string) => callbacks.onEnd(transcript),
          onError: (error: Error) => callbacks.onError(error),
        },
        context,
      )
    } else super.start({ ...callbacks, onFinal: (transcript: string) => callbacks.onFinal(transcript.trim()) }, context)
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
