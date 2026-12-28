<script setup lang="ts">
import { computed, reactive, ref, shallowRef } from 'vue'
// @ts-expect-error The built JavaScript subpath has no declaration file.
import { useSpeechHandler, WebSpeechHandler } from '@opentiny/tiny-robot/dist/sender-actions/index.js'
import type { SpeechCallbacks, SpeechHandler, SpeechHookOptions } from '@opentiny/tiny-robot'
import type { WebSpeechHandler as SourceWebSpeechHandler } from '../../../../components/src/sender-actions/voice-button/webSpeechHandler'

const BuiltWebSpeechHandler: typeof SourceWebSpeechHandler = WebSpeechHandler

const props = defineProps<{
  recognition?:
    'default' | 'custom' | 'subclass' | 'delegating' | 'wrapped' | 'async-wrapped' | 'custom-start' | 'custom-stop'
  handler?: SpeechHandler
}>()
const emit = defineEmits<{ cleanup: [] }>()
const starts = shallowRef(0)
const events = ref<string[]>([])
class CustomSpeechHandler extends BuiltWebSpeechHandler {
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
class DelegatingSpeechHandler extends BuiltWebSpeechHandler {
  active = false

  constructor() {
    super({})
  }

  start(callbacks: SpeechCallbacks) {
    this.active = true
    if (props.recognition === 'custom-start') callbacks.onStart()
    else if (props.recognition === 'wrapped') {
      super.start({ ...callbacks, onFinal: (transcript) => callbacks.onFinal(transcript.trim()) })
    } else super.start(callbacks)
  }
}
class CustomStopSpeechHandler extends DelegatingSpeechHandler {
  stop() {
    this.active = false
    super.stop()
  }
}
class AsyncSpeechHandler extends BuiltWebSpeechHandler {
  async start(callbacks: SpeechCallbacks) {
    await Promise.resolve()
    super.start({ ...callbacks, onFinal: (transcript) => callbacks.onFinal(transcript.trim()) })
  }
}
const delegatingHandler = reactive(
  props.recognition === 'custom-stop' ? new CustomStopSpeechHandler() : new DelegatingSpeechHandler(),
)
const delegatingActive = computed(() => delegatingHandler.active)
const handlers = {
  default: undefined,
  custom: ref(new BuiltWebSpeechHandler({ lang: 'zh-CN' })).value,
  subclass: subclassHandler,
  delegating: delegatingHandler,
  wrapped: delegatingHandler,
  'async-wrapped': reactive(new AsyncSpeechHandler({})),
  'custom-start': delegatingHandler,
  'custom-stop': delegatingHandler,
}
const options: SpeechHookOptions = props.recognition
  ? {
      customHandler: props.handler ?? handlers[props.recognition],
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
    <output data-testid="delegating-active">{{ delegatingActive }}</output>
  </div>
  <button v-else type="button" @click="start">启动次数 {{ starts }}</button>
</template>
