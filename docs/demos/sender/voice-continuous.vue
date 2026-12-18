<script setup lang="ts">
import { onMounted, shallowRef } from 'vue'
import { TrSender, TrVoiceButton } from '@opentiny/tiny-robot'

const supported = shallowRef(false)
const input = shallowRef('')
const status = shallowRef('就绪')
const language = shallowRef('')
const confirmed = shallowRef('')
const preview = shallowRef('')
const events = shallowRef<string[]>([])
const speechConfig = { continuous: true, interimResults: true }

onMounted(() => {
  supported.value = typeof (window.webkitSpeechRecognition || window.SpeechRecognition) === 'function'
})

const record = (name: string, text?: string) => {
  events.value = [...events.value, text === undefined ? name : name + ' ' + JSON.stringify(text)]
}

const handleStart = () => {
  status.value = '识别中'
  language.value = document.documentElement.lang.trim() || navigator.language
  confirmed.value = ''
  preview.value = ''
  events.value = []
  record('start')
}

const handleInterim = (text: string) => {
  preview.value = text
  record('interim', text)
}

const handleFinal = (text: string) => {
  confirmed.value += text
  record('final', text)
}

const handleEnd = () => {
  status.value = '已结束'
  preview.value = ''
  record('end')
}

const handleError = (error: Error) => {
  status.value = '识别失败 ' + error.message
  preview.value = ''
  record('error', error.message)
}
</script>

<template>
  <div style="display: grid; gap: 12px">
    <p v-if="!supported" role="status">当前浏览器未提供 Web Speech 语音识别。</p>
    <p v-else>点击麦克风连续说两句话，中间稍作停顿，再点击停止。已确认内容会逐段写入输入框。</p>
    <tr-sender v-model="input" mode="multiple" placeholder="语音识别结果">
      <template #footer-right>
        <tr-voice-button
          :speech-config="speechConfig"
          tooltip="开始或停止语音识别"
          @speech-start="handleStart"
          @speech-interim="handleInterim"
          @speech-final="handleFinal"
          @speech-end="handleEnd"
          @speech-error="handleError"
        />
      </template>
    </tr-sender>
    <p role="status">{{ status }}</p>
    <dl style="margin: 0; overflow-wrap: anywhere">
      <dt>本轮识别语言（按页面语言、浏览器语言依次解析）</dt>
      <dd style="margin: 0 0 8px">{{ language || '开始识别后显示' }}</dd>
      <dt>本轮已确认文本</dt>
      <dd style="margin: 0 0 8px">{{ confirmed || '暂无' }}</dd>
      <dt>当前完整预览</dt>
      <dd style="margin: 0">{{ preview || '暂无' }}</dd>
    </dl>
    <details open>
      <summary>本轮事件记录</summary>
      <ol v-if="events.length" style="max-height: 220px; overflow: auto; overflow-wrap: anywhere">
        <li v-for="(event, index) in events" :key="index">
          <code>{{ event }}</code>
        </li>
      </ol>
      <p v-else>暂无事件</p>
    </details>
  </div>
</template>
