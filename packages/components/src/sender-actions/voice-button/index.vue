<script setup lang="ts">
import { computed } from 'vue'
import type { EditorEvents } from '@tiptap/core'
import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import type { Transaction } from '@tiptap/pm/state'
import { useSenderContext } from '../../sender/context'
import { TEMPLATE_ZERO_WIDTH_REPAIR } from '@opentiny/tiny-robot-core/sender/editor'
import { useSpeechHandler } from './useSpeechHandler'
import ActionButton from '../action-button/index.vue'
import { IconVoice, IconRecordingWave } from '@opentiny/tiny-robot-svgs'
import type { VoiceButtonProps, VoiceButtonEmits } from './index.type'

const props = withDefaults(defineProps<VoiceButtonProps>(), {
  tooltipPlacement: 'top',
  autoInsert: true,
})

const emit = defineEmits<VoiceButtonEmits>()

// 从 Context 获取最小依赖：只需要 editor 和 disabled
const { editor, disabled: contextDisabled } = useSenderContext()
const isDisabled = computed(() => props.disabled || contextDisabled.value)
let confirmedTranscript = ''
let autoReplace = false
let sessionDoc: ProseMirrorNode | undefined
let insertionRange: { from: number; to: number } | undefined

const beginSession = () => {
  confirmedTranscript = ''
  autoReplace = props.speechConfig?.autoReplace ?? false
  sessionDoc = editor.value?.state.doc
  insertionRange = undefined
}

// 语音配置 - 使用普通对象而不是 computed，避免每次都创建新对象
const customHandler = props.speechConfig?.customHandler
const speechOptions = {
  ...props.speechConfig,
  onStart: () => {
    emit('speech-start')
  },
  onInterim: (transcript: string) => {
    emit('speech-interim', transcript)
  },
  onFinal: (transcript: string) => {
    if (autoReplace || props.autoInsert) confirmedTranscript += transcript
    // 自动插入到编辑器(可配置)
    const currentEditor = editor.value
    // 外部编辑产生新文档，旧会话不能再整框覆盖。
    if (sessionDoc !== currentEditor?.state.doc) sessionDoc = undefined
    if (props.autoInsert && currentEditor && transcript && sessionDoc) {
      const docBefore = currentEditor.state.doc
      const rangeBefore = insertionRange && { ...insertionRange }
      const chain = currentEditor.chain()
      // 插入内容
      if (autoReplace) {
        chain.setContent({
          type: 'doc',
          content: [{ type: 'paragraph', content: [{ type: 'text', text: confirmedTranscript }] }],
        })
      } else if (customHandler) {
        chain.insertContent(transcript + ' ')
      } else {
        // 浏览器只保证同一轮连续结果之间的空格。
        const { from, to } = insertionRange ?? currentEditor.state.selection
        const before = currentEditor.state.doc.resolve(from).nodeBefore?.text ?? ''
        const after = currentEditor.state.doc.resolve(to).nodeAfter?.text ?? ''
        const wordEnd = /[\p{Script=Latin}\p{Nd}]\p{M}*$/u
        const wordStart = /^[\p{Script=Latin}\p{Nd}]/u
        const prefix = wordEnd.test(before) && wordStart.test(confirmedTranscript) ? ' ' : ''
        const suffix = wordEnd.test(confirmedTranscript) && wordStart.test(after) ? ' ' : ''
        const text = prefix + confirmedTranscript + suffix
        chain.insertContentAt({ from, to }, { type: 'text', text }).command(({ tr }) => {
          const end = tr.selection.from
          insertionRange = { from: end - text.length, to: end }
          return true
        })
      }
      let voiceTransaction: Transaction
      chain.command(({ tr }) => {
        // 更新监听器可能同步写入另一份草稿，必须在派发事务前记录本次写入。
        voiceTransaction = tr
        sessionDoc = tr.doc
        return true
      })
      const followAppendedTransactions = ({ transaction, appendedTransactions }: EditorEvents['transaction']) => {
        if (transaction !== voiceTransaction) return
        // 模板修正属于同一次写入，也可能移动已插入文本的位置。
        for (const appended of appendedTransactions) {
          if (!appended.docChanged) continue
          if (!appended.getMeta(TEMPLATE_ZERO_WIDTH_REPAIR)) {
            sessionDoc = undefined
            break
          }
          sessionDoc = appended.doc
          if (insertionRange) {
            const from = appended.mapping.map(insertionRange.from, 1)
            const to = appended.mapping.map(insertionRange.to, -1)
            insertionRange = { from, to: Math.max(from, to) }
          }
        }
      }
      currentEditor.on('transaction', followAppendedTransactions)
      try {
        chain.run()
      } finally {
        currentEditor.off('transaction', followAppendedTransactions)
      }
      // 事务被拒绝时编辑器文档不变，恢复本轮会话文档，避免后续 final 被误判为外部编辑。
      if (currentEditor.state.doc === docBefore) {
        sessionDoc = docBefore
        insertionRange = rangeBefore
      } else {
        // 确保光标在内容末尾
        currentEditor.commands.focus('end')
      }
    }
    emit('speech-final', transcript)
  },
  onEnd: (transcript?: string) => {
    // 结束后聚焦编辑器，确保光标可见
    if (editor.value) {
      editor.value.commands.focus('end')
    }
    emit('speech-end', transcript)
  },
  onError: (error: Error) => {
    confirmedTranscript = ''
    sessionDoc = undefined
    emit('speech-error', error)
  },
}

// 使用语音 Hook
const { speechState, start, stop } = useSpeechHandler(speechOptions, beginSession)

// 处理点击
const handleClick = async () => {
  if (isDisabled.value) return
  // 拦截器支持
  if (props.onButtonClick) {
    let prevented = false
    await props.onButtonClick(speechState.isRecording, () => {
      prevented = true
    })
    if (prevented) return
  }
  if (speechState.isRecording) {
    stop()
  } else {
    start()
  }
}

// 图标组件
const VoiceIcon = computed(() => props.icon ?? IconVoice)

// 录音中的图标
const RecordingIcon = computed(() => props.recordingIcon ?? IconRecordingWave)

// 暴露方法
defineExpose({
  start,
  stop,
  speechState,
})
</script>

<template>
  <!-- 仅在浏览器支持时显示 -->
  <ActionButton
    v-if="speechState.isSupported"
    :icon="VoiceIcon"
    :disabled="isDisabled"
    :size="size"
    :tooltip="tooltip"
    :tooltip-placement="tooltipPlacement"
    :class="{ 'is-recording': speechState.isRecording }"
    @click="handleClick"
  >
    <template v-if="$slots.icon" #icon>
      <slot name="icon" :is-recording="speechState.isRecording" />
    </template>
    <template v-else-if="speechState.isRecording" #icon>
      <component :is="RecordingIcon" />
    </template>
  </ActionButton>
  <!-- 自定义录音 UI (插槽) -->
  <slot name="recording-overlay" :is-recording="speechState.isRecording" :stop="stop" />
</template>

<style lang="less" scoped>
:deep(.tr-voice-button-wave) {
  display: block;
  width: 140px;
  height: 18px;
}

:deep(.is-recording) {
  opacity: 0.8;
}
</style>
