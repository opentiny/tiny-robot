/**
 * 编辑器初始化和管理
 */

import { ref, watch, onBeforeUnmount, nextTick, toRef } from 'vue'
import { useEditor as useTiptapEditor } from '@tiptap/vue-3'
import {
  createSenderEditorExtensions,
  getMentions,
  handleSenderPlainTextPaste,
  NODE_TYPE_NAMES,
} from '@opentiny/tiny-robot-core/sender/editor'
import type { SenderEmits, UseEditorReturn } from '../index.type'
import type { SenderPropsWithDefaults } from '../index.vue'

function isSameModel(editor: NonNullable<UseEditorReturn['editor']['value']>, value: string | undefined) {
  return value === editor.getText({ blockSeparator: '\n' }) && (value !== '' || getMentions(editor).length === 0)
}

/**
 * 编辑器 Hook
 *
 * 职责：
 * - 初始化编辑器
 * - 管理编辑器状态
 * - 处理编辑器事件
 * - 提供编辑器实例
 *
 */
export function useEditor(props: SenderPropsWithDefaults, emit: SenderEmits): UseEditorReturn {
  const editorRef = ref<HTMLElement | null>(null)
  const isComposing = ref(false)
  const hasPendingModelValue = ref(false)
  let pendingModelTimer: ReturnType<typeof setTimeout> | undefined
  let emittedModel: { text: string } | undefined

  // 将 placeholder 转换为响应式引用
  const placeholderRef = toRef(props, 'placeholder')

  /**
   * 构建扩展列表
   *
   * 基础扩展 + 用户传入的扩展
   */
  const buildExtensions = () =>
    createSenderEditorExtensions({
      placeholder: () => placeholderRef.value || '请输入内容...',
      extensions: props.extensions,
    })

  const editor = useTiptapEditor({
    content: props.modelValue ?? props.defaultValue ?? '',
    extensions: buildExtensions(),
    autofocus: props.autofocus ? 'end' : false,
    coreExtensionOptions: {
      clipboardTextSerializer: { blockSeparator: '\n' },
    },
    editorProps: {
      attributes: {
        class: 'tr-sender-editor',
        enterkeyhint: props.enterkeyhint,
      },
      handleDOMEvents: {
        compositionstart: () => {
          clearTimeout(pendingModelTimer)
          pendingModelTimer = undefined
          isComposing.value = true
          return false
        },
        compositionend: () => {
          isComposing.value = false
          if (hasPendingModelValue.value) {
            clearTimeout(pendingModelTimer)
            // 等待 ProseMirror 同步最终输入及父组件回传模型。
            pendingModelTimer = setTimeout(() => {
              pendingModelTimer = undefined
              const currentEditor = editor.value
              if (!currentEditor || currentEditor.isDestroyed) return
              if (isComposing.value || currentEditor.view.composing) return
              if (!hasPendingModelValue.value) return

              hasPendingModelValue.value = false
              const externalValue = props.modelValue
              if (!isSameModel(currentEditor, externalValue)) {
                currentEditor.commands.setContent(externalValue ?? '', { emitUpdate: false })
              }
            }, 0)
          }
          return false
        },
      },
      // 处理粘贴事件 - 只粘贴纯文本
      handlePaste(view, event) {
        if (!handleSenderPlainTextPaste(view, event, props.mode, NODE_TYPE_NAMES.TEMPLATE_BLOCK)) return false

        nextTick(() => {
          const currentEditor = editor.value
          if (currentEditor && !currentEditor.isDestroyed && currentEditor.view === view) {
            currentEditor.commands.scrollIntoView()
          }
        })

        return true
      },
    },
    onUpdate: (props) => {
      const text = props.editor.getText({ blockSeparator: '\n' })
      const update = { text }
      emittedModel = update
      emit('update:modelValue', text)
      emit('input', text)
      // 只在本轮 Vue 回写内识别编辑器发出的值，避免屏蔽之后的宿主清空。
      nextTick(() => {
        if (emittedModel === update) emittedModel = undefined
      })
    },
    onFocus: (props) => {
      emit('focus', props.event as FocusEvent)
    },
    onBlur: (props) => {
      emit('blur', props.event as FocusEvent)
    },
  })

  // 监听外部 modelValue 变化
  watch(
    () => props.modelValue,
    (newValue) => {
      const currentEditor = editor.value
      if (!currentEditor || currentEditor.isDestroyed) return
      if (emittedModel && newValue === emittedModel.text) {
        hasPendingModelValue.value = false
        return
      }
      if (isComposing.value || currentEditor.view.composing || pendingModelTimer !== undefined) {
        hasPendingModelValue.value = true
        return
      }

      if (!isSameModel(currentEditor, newValue)) {
        currentEditor.commands.setContent(newValue ?? '', { emitUpdate: false })
      }
    },
  )

  // 监听 placeholder 变化，强制更新视图
  watch(
    () => props.placeholder,
    () => {
      if (editor.value) {
        const { state } = editor.value
        const tr = state.tr
        editor.value.view.dispatch(tr)
      }
    },
  )

  // 监听 enterkeyhint 变化，动态更新属性
  watch(
    () => props.enterkeyhint,
    (newHint) => {
      if (editor.value) {
        const editorElement = editor.value.view.dom
        if (newHint) {
          editorElement.setAttribute('enterkeyhint', newHint)
        } else {
          editorElement.removeAttribute('enterkeyhint')
        }
      }
    },
  )

  // 清理
  onBeforeUnmount(() => {
    clearTimeout(pendingModelTimer)
    pendingModelTimer = undefined
    hasPendingModelValue.value = false
    editor.value?.destroy()
  })

  return {
    editor,
    editorRef,
  }
}
