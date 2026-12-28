<script setup lang="ts">
import { computed, nextTick, reactive, ref, shallowRef } from 'vue'
// @ts-expect-error The built JavaScript subpath has no declaration file.
import { useSpeechHandler, WebSpeechHandler } from '@opentiny/tiny-robot/dist/sender-actions/index.js'
import type {
  SpeechCallbacks,
  SpeechConfig,
  SpeechHandler,
  SpeechHookOptions,
  SpeechStartContext,
} from '@opentiny/tiny-robot'
type BuiltNativeHandler = {
  start(callbacks: SpeechCallbacks, context?: SpeechStartContext): Promise<void> | void
  stop(): Promise<void> | void
  isSupported(): boolean
  dispose(): void
}
const BuiltWebSpeechHandler: new (options: SpeechConfig) => BuiltNativeHandler = WebSpeechHandler

const props = defineProps<{
  recognition?:
    | 'default'
    | 'custom'
    | 'subclass'
    | 'delegating'
    | 'wrapped'
    | 'rebuilt'
    | 'stored'
    | 'async-wrapped'
    | 'async-all-wrapped'
    | 'wrapped-end'
    | 'custom-start'
    | 'custom-stop'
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
  callbacks!: SpeechCallbacks

  constructor() {
    super({})
  }

  start(callbacks: SpeechCallbacks, context?: SpeechStartContext) {
    this.active = true
    if (props.recognition === 'custom-start') callbacks.onStart()
    else if (props.recognition === 'wrapped') {
      super.start({ ...callbacks, onFinal: (transcript: string) => callbacks.onFinal(transcript.trim()) }, context)
    } else if (props.recognition === 'rebuilt') {
      const { onStart, onInterim, onFinal, onEnd, onError } = callbacks
      super.start({ onStart, onInterim, onFinal, onEnd, onError }, context)
    } else if (props.recognition === 'stored') {
      this.callbacks = callbacks
      super.start(this.callbacks, context)
    } else if (props.recognition === 'wrapped-end') {
      super.start(
        {
          ...callbacks,
          onEnd: (transcript?: string) => {
            callbacks.onEnd(transcript)
            this.active = false
          },
        },
        context,
      )
    } else super.start(callbacks, context)
  }
}
class CustomStopSpeechHandler extends DelegatingSpeechHandler {
  stop() {
    this.active = false
    super.stop()
  }
}
class AsyncSpeechHandler extends BuiltWebSpeechHandler {
  callbacks!: SpeechCallbacks

  async start(callbacks: SpeechCallbacks, context?: SpeechStartContext) {
    this.callbacks = callbacks
    if (props.recognition === 'async-all-wrapped') await nextTick()
    else await Promise.resolve()
    if (props.recognition === 'async-all-wrapped') {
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
    } else
      super.start({ ...this.callbacks, onFinal: (transcript: string) => callbacks.onFinal(transcript.trim()) }, context)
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
  rebuilt: delegatingHandler,
  stored: delegatingHandler,
  'async-wrapped': reactive(new AsyncSpeechHandler({})),
  'async-all-wrapped': reactive(new AsyncSpeechHandler({})),
  'wrapped-end': reactive(new DelegatingSpeechHandler()),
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
const disposeNative = () => {
  const handler = props.handler ?? handlers[props.recognition ?? 'custom']
  if (handler instanceof BuiltWebSpeechHandler) handler.dispose()
}
</script>

<template>
  <div v-if="props.recognition">
    <button type="button" data-testid="start-voice" @click="start">start</button>
    <button type="button" data-testid="stop-voice" @click="stop">stop</button>
    <button type="button" data-testid="dispose-voice" @click="disposeNative">dispose</button>
    <output data-testid="voice-events">{{ JSON.stringify(events) }}</output>
    <output data-testid="recording">{{ speechState.isRecording }}</output>
    <output data-testid="subclass-active">{{ subclassActive }}</output>
    <output data-testid="delegating-active">{{ delegatingActive }}</output>
  </div>
  <button v-else type="button" @click="start">启动次数 {{ starts }}</button>
</template>
