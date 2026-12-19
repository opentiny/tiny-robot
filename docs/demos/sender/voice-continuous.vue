<script setup lang="ts">
import { computed, onMounted, shallowRef } from 'vue'
import { TrSender, TrVoiceButton } from '@opentiny/tiny-robot'

const supported = shallowRef(false)
const input = shallowRef('识别前已有的输入内容')
const autoReplace = shallowRef(false)
const errorMessage = shallowRef('')
const speechConfig = computed(() => ({ continuous: true, interimResults: true, autoReplace: autoReplace.value }))

onMounted(() => {
  supported.value = typeof (window.webkitSpeechRecognition || window.SpeechRecognition) === 'function'
})

const handleError = (error: Error) => {
  errorMessage.value = '识别失败 ' + error.message
}
</script>

<template>
  <div style="display: grid; gap: 12px">
    <p v-if="!supported" role="status">当前浏览器未提供 Web Speech 语音识别。</p>
    <p v-else>点击麦克风开始，再次点击停止。</p>
    <label><input v-model="autoReplace" type="checkbox" />整框替换（下一轮生效）</label>
    <p>默认插入识别结果，开启替换后覆盖原有内容。</p>
    <tr-sender v-model="input" mode="multiple" placeholder="语音识别结果">
      <template #footer-right>
        <tr-voice-button
          :speech-config="speechConfig"
          tooltip="开始或停止语音识别"
          @speech-start="errorMessage = ''"
          @speech-error="handleError"
        />
      </template>
    </tr-sender>
    <p v-if="errorMessage" role="alert">{{ errorMessage }}</p>
  </div>
</template>
