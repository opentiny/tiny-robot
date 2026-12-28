<script setup lang="ts">
import { computed, reactive, ref, shallowRef } from 'vue'
// @ts-expect-error The built JavaScript subpath has no declaration file.
import { useSpeechHandler, WebSpeechHandler } from '@opentiny/tiny-robot/dist/sender-actions/index.js'
import type { SpeechCallbacks, SpeechHandler, SpeechHookOptions } from '@opentiny/tiny-robot'

const props = defineProps<{ recognition?: 'default' | 'custom' | 'subclass'; handler?: SpeechHandler }>()
const emit = defineEmits<{ cleanup: [] }>()
const starts = shallowRef(0)
const events = ref<string[]>([])
class CustomSpeechHandler extends WebSpeechHandler {
  active = false

  constructor() {
    super({})
  }

  start(callbacks: SpeechCallbacks) {
    this.active = true
    callbacks.onStart()
  }

  stop() {
    this.active = false
    events.value.push('cleanup')
    emit('cleanup')
  }
}
const subclassHandler = reactive(new CustomSpeechHandler())
const subclassActive = computed(() => subclassHandler.active)
const options: SpeechHookOptions = props.recognition
  ? {
      customHandler:
        props.handler ??
        (props.recognition === 'subclass'
          ? subclassHandler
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
    <output data-testid="subclass-active">{{ subclassActive }}</output>
  </div>
  <button v-else type="button" @click="start">启动次数 {{ starts }}</button>
</template>
