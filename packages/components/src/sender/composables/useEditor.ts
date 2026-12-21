/**
 * 编辑器初始化和管理
 */

import { ref, watch, onBeforeUnmount, nextTick, toRef } from 'vue'
import { useEditor as useTiptapEditor } from '@tiptap/vue-3'
import Document from '@tiptap/extension-document'
import Paragraph from '@tiptap/extension-paragraph'
import Text from '@tiptap/extension-text'
import History from '@tiptap/extension-history'
import Placeholder from '@tiptap/extension-placeholder'
import CharacterCount from '@tiptap/extension-character-count'
import { Extension, type AnyExtension, type JSONContent } from '@tiptap/core'
import { Plugin } from '@tiptap/pm/state'
import type { SenderEmits, UseEditorReturn } from '../index.type'
import type { SenderPropsWithDefaults } from '../index.vue'
import { countGraphemes } from '../utils/countGraphemes'
import { ImeGuard } from '../extensions/ime'
import { getTextFromParagraphs } from '../extensions/utils/paragraphs'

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
  let formatChangedDuringComposition = false
  let pendingModelTimer: ReturnType<typeof setTimeout> | undefined

  // 将 placeholder 转换为响应式引用
  const placeholderRef = toRef(props, 'placeholder')

  /**
   * 构建扩展列表
   *
   * 基础扩展 + 用户传入的扩展
   */
  const buildExtensions = (): AnyExtension[] => {
    const extensions: AnyExtension[] = [
      Document,
      Paragraph,
      Text,
      History, // 提供 undo/redo 功能
      ImeGuard,
      Placeholder.configure({
        placeholder: () => placeholderRef.value || '请输入内容...',
      }),
      CharacterCount.configure({
        mode: 'textSize',
        textCounter: countGraphemes,
      }),
    ]

    if (props.extensions?.length) {
      extensions.push(...props.extensions)
    }

    extensions.push(
      Extension.create({
        name: 'senderClipboardTextSerializer',
        priority: Number.MIN_SAFE_INTEGER,
        addProseMirrorPlugins: () => [
          new Plugin({
            props: {
              clipboardTextSerializer: (_slice, view) => {
                const ranges = view.state.selection.ranges
                return getTextFromParagraphs(editor.value!, {
                  range: {
                    from: Math.min(...ranges.map(({ $from }) => $from.pos)),
                    to: Math.max(...ranges.map(({ $to }) => $to.pos)),
                  },
                })
              },
            },
          }),
        ],
      }),
    )

    return extensions
  }

  const normalizeLineEndings = (text: string) => text.replace(/\r\n?/g, '\n')

  const createDocumentFromText = (text: string): JSONContent => ({
    type: 'doc',
    content: normalizeLineEndings(text)
      .split('\n')
      .map((line) => ({
        type: 'paragraph',
        ...(line ? { content: [{ type: 'text', text: line }] } : {}),
      })),
  })

  const valueContent = (value: string) => (props.valueFormat === 'html' ? value : createDocumentFromText(value))

  const editor = useTiptapEditor({
    content: valueContent(props.modelValue ?? props.defaultValue ?? ''),
    extensions: buildExtensions(),
    autofocus: props.autofocus ? 'end' : false,
    enableCoreExtensions: { clipboardTextSerializer: false },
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

              hasPendingModelValue.value = false
              const externalValue =
                props.modelValue ?? (formatChangedDuringComposition ? getTextFromParagraphs(currentEditor) : '')
              const comparableValue = props.valueFormat === 'html' ? externalValue : normalizeLineEndings(externalValue)
              const formatChanged = formatChangedDuringComposition
              formatChangedDuringComposition = false
              if (
                (formatChanged && props.modelValue !== undefined) ||
                comparableValue !== getTextFromParagraphs(currentEditor)
              ) {
                currentEditor.commands.setContent(valueContent(externalValue), { emitUpdate: false })
              }
            }, 0)
          }
          return false
        },
      },
      // 处理粘贴事件 - 只粘贴纯文本
      handlePaste(view, event) {
        const text = event.clipboardData?.getData('text/plain')
        if (!text) return false

        // Normalize platform line endings before applying the single-line behavior.
        const normalizedText = text.replace(/\r\n?/g, '\n')
        const processedText = props.mode === 'single' ? normalizedText.replace(/\n/g, ' ') : normalizedText

        // 插入纯文本
        const { state } = view
        const { tr } = state
        tr.insertText(processedText)
        view.dispatch(tr)

        nextTick(() => {
          editor.value?.commands.scrollIntoView()
        })

        return true
      },
    },
    onUpdate: (props) => {
      const text = getTextFromParagraphs(props.editor)
      emit('update:modelValue', text)
      emit('input', text)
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
    () => [props.modelValue, props.valueFormat] as const,
    ([newValue, format], [, previousFormat]) => {
      if (isComposing.value || editor.value?.view.composing || pendingModelTimer !== undefined) {
        hasPendingModelValue.value = true
        formatChangedDuringComposition ||= format !== previousFormat
        return
      }

      const currentEditor = editor.value
      if (!currentEditor) return
      const currentText = getTextFromParagraphs(currentEditor)
      const value = newValue ?? (format !== previousFormat ? currentText : '')
      const comparableValue = format === 'html' ? value : normalizeLineEndings(value)
      if (comparableValue !== currentText || (format !== previousFormat && newValue !== undefined)) {
        currentEditor.commands.setContent(valueContent(value), { emitUpdate: false })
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
    editor.value?.destroy()
  })

  return {
    editor,
    editorRef,
  }
}
