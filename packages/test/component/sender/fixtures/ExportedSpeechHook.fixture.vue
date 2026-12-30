<script setup lang="ts">
import { nextTick, reactive, ref, shallowRef } from 'vue'
// @ts-expect-error The built JavaScript subpath has no declaration file.
import { useSpeechHandler, WebSpeechHandler } from '@opentiny/tiny-robot/dist/sender-actions/index.js'
import type { SpeechCallbacks, SpeechHandler, SpeechHookOptions } from '@opentiny/tiny-robot'

const props = defineProps<{ recognition?: 'default' | 'custom' | 'subclass' | 'async'; handler?: SpeechHandler }>()
const emit = defineEmits<{ cleanup: [] }>()
const starts = shallowRef(0)
const events = ref<string[]>([])
class CustomSpeechHandler extends WebSpeechHandler {
  constructor() {
    super({})
  }

  start(callbacks: SpeechCallbacks) {
    callbacks.onStart()
  }

  stop() {
    events.value.push('cleanup')
    emit('cleanup')
  }
}
class AsyncSpeechHandler extends WebSpeechHandler {
  constructor() {
    super({})
  }

  async start(callbacks: SpeechCallbacks) {
    await nextTick()
    super.start({
      onStart: () => void nextTick(callbacks.onStart),
      onInterim: (text: string) => void nextTick(() => callbacks.onInterim(text)),
      onFinal: (text: string) => void nextTick(() => callbacks.onFinal(text)),
      onEnd: (text?: string) => void nextTick(() => callbacks.onEnd(text)),
      onError: (error: Error) => void nextTick(() => callbacks.onError(error)),
    })
  }
}
const options: SpeechHookOptions = props.recognition
  ? {
      customHandler:
        props.handler ??
        (props.recognition === 'subclass'
          ? new CustomSpeechHandler()
          : props.recognition === 'async'
            ? reactive(new AsyncSpeechHandler())
            : props.recognition === 'custom'
              ? ref(new WebSpeechHandler({ lang: 'zh-CN' })).value
              : undefined),
      onStart: () => events.value.push('start'),
      onFinal: (transcript) => events.value.push('final:' + transcript),
      onEnd: () => events.value.push('end'),
      onError: (error) => events.value.push('error:' + error.message),
    }
  : {
      customHandler: {
        isSupported: () => true,
        start: () => {
          starts.value++
        },
        stop: () => undefined,
      },
      onError: () => undefined,
    }
const { start, stop, speechState } = useSpeechHandler(options)
</script>

<template>
  <div v-if="props.recognition">
    <button type="button" data-testid="start-voice" @click="start">start</button>
    <button type="button" data-testid="stop-voice" @click="stop">stop</button>
    <output data-testid="voice-events">{{ JSON.stringify(events) }}</output>
    <output data-testid="recording">{{ speechState.isRecording }}</output>
  </div>
  <button v-else type="button" @click="start">启动次数 {{ starts }}</button>
</template>
