<script setup lang="ts">
import { ref, shallowRef } from 'vue'
// @ts-expect-error The built JavaScript subpath has no declaration file.
import { useSpeechHandler, WebSpeechHandler } from '@opentiny/tiny-robot/dist/sender-actions/index.js'
import type { SpeechHookOptions } from '@opentiny/tiny-robot'

const props = defineProps<{ recognition?: 'default' | 'custom' }>()
const starts = shallowRef(0)
const events = ref<string[]>([])
const options: SpeechHookOptions = props.recognition
  ? {
      customHandler: props.recognition === 'custom' ? ref(new WebSpeechHandler({ lang: 'zh-CN' })).value : undefined,
      onStart: () => events.value.push('start'),
      onFinal: (transcript) => events.value.push('final:' + transcript),
      onEnd: () => events.value.push('end'),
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
