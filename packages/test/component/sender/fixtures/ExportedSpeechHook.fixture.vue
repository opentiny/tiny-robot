<script setup lang="ts">
import { shallowRef } from 'vue'
// @ts-expect-error The built JavaScript subpath has no declaration file.
import { useSpeechHandler } from '@opentiny/tiny-robot/dist/sender-actions/index.js'
import type { SpeechHookOptions } from '@opentiny/tiny-robot'

const starts = shallowRef(0)
const options: SpeechHookOptions = {
  customHandler: {
    isSupported: () => true,
    start: () => {
      starts.value++
    },
    stop: () => undefined,
  },
  onError: () => undefined,
}
const { start } = useSpeechHandler(options)
</script>

<template>
  <button type="button" @click="start">启动次数 {{ starts }}</button>
</template>
