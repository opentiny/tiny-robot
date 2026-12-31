/**
 * Sender 核心逻辑聚合
 *
 * 职责：
 * - 统一管理所有 Hook 的初始化顺序
 * - 解决循环依赖问题
 * - 自动组装 Context 和 Expose
 * - 作为逻辑层与视图层的桥梁
 */

import { EditorView } from '@tiptap/pm/view'
import { computed, provide, toRef, watch } from 'vue'
import type { SenderEmits, StructuredData } from '../index.type'
import type { SenderPropsWithDefaults } from '../index.vue'
import { SENDER_INTERNAL_CONTEXT_KEY } from '../context/internal'
import {
  MentionPluginKey,
  SuggestionPluginKey,
  TemplateSelectDropdownPluginKey,
  getTemplateStructuredData,
  getTextWithTemplates,
  getMentionStructuredData,
  getTextWithMentions,
  getMentions,
} from '../extensions'
import { getCombinedStructuredData } from '../extensions/template/utils'
import { getTextFromParagraphs } from '../extensions/utils/paragraphs'
import { EXTENSION_NAMES } from '../extensions/constants'
import { isImeKeyEvent } from '@opentiny/tiny-robot-core/sender/editor'
import { SENDER_CONTEXT_KEY, type SenderContext } from '../types/context'
import { setupSenderContentRegistration } from '../../shared/composables'
import { useEditor } from './useEditor'
import { useKeyboardShortcuts } from './useKeyboardShortcuts'
import { useModeSwitch } from './useModeSwitch'
import { useAutoSize } from './useAutoSize'
import { useSenderContentRegistry } from './useSenderContentRegistry'
import { countGraphemes } from '../utils/countGraphemes'
import { canSubmitSender, hasSenderContent, hasSenderEditorContent, isSenderOverLimit } from '@opentiny/tiny-robot-core'

/**
 * useSenderCore 返回类型
 */
export interface UseSenderCoreReturn {
  /**
   * Context 对象（用于 provide）
   */
  context: SenderContext

  /**
   * 需要暴露给父组件的方法（用于 defineExpose）
   */
  expose: {
    submit: () => void
    clear: () => void
    cancel: () => void
    focus: () => void
    blur: () => void
    setContent: (content: string) => void
    getContent: () => string
    editor: SenderContext['editor']
  }
}

/**
 * Sender 核心逻辑 Hook
 *
 * 一键获取完整的 context 和 expose 对象
 */
export function useSenderCore(props: SenderPropsWithDefaults, emit: SenderEmits): UseSenderCoreReturn {
  // ========================================
  // 1. 初始化编辑器（必须最先初始化，因为其他逻辑依赖它）
  // ========================================

  const { editor, editorRef } = useEditor(props, emit)

  // ========================================
  // 2. 基础状态计算（依赖 editor）
  // ========================================

  const getEditorText = () => (editor.value ? getTextWithTemplates(editor.value) : '')
  const getHasEditorContent = (text: string) => {
    const hasMention = !text.trim() && !!editor.value && getMentions(editor.value).length > 0
    return hasSenderEditorContent(text, hasMention)
  }
  const hasEditorContent = computed(() => getHasEditorContent(getEditorText()))

  const { hasRegisteredContent, registerContent, externalPayloads } = useSenderContentRegistry()

  const hasContent = computed(() => {
    return hasSenderContent({
      hasEditorContent: hasEditorContent.value,
      hasRegisteredContent: hasRegisteredContent.value,
      hasExternalContent: Boolean(props.hasExternalContent),
    })
  })

  const characterCount = computed(() => countGraphemes(getEditorText()))

  const isOverLimit = computed(() => {
    return !!props.maxLength && isSenderOverLimit(characterCount.value, props.maxLength)
  })

  const checkCanSubmit = () => {
    const { disabled, loading, maxLength } = props
    if (disabled || loading) return false

    const text = getEditorText()
    const content = {
      hasEditorContent: getHasEditorContent(text),
      hasRegisteredContent: hasRegisteredContent.value,
      hasExternalContent: Boolean(props.hasExternalContent),
    }
    return canSubmitSender({
      ...content,
      characterCount: maxLength && hasSenderContent(content) ? countGraphemes(text) : 0,
      maxLength,
      disabled,
      loading,
      submitDisabled: Boolean(props.defaultActions?.submit?.disabled),
    })
  }
  const canSubmit = computed(checkCanSubmit)

  // ========================================
  // 3. 定义核心方法（submit 需要在键盘处理器之前定义）
  // ========================================

  const submit = () => {
    // Tiptap 文档更新不经过 Vue 响应式系统；程序化/键盘提交必须读取当前内容，
    // 不能依赖可能尚未重新计算的 canSubmit computed。
    if (!editor.value || !checkCanSubmit()) return

    // 构建结构化数据（第二个参数，可选）
    const extensions = editor.value.extensionManager.extensions
    const hasTemplateExtension = extensions.some((ext) => ext.name === EXTENSION_NAMES.TEMPLATE)
    const hasMentionExtension = extensions.some((ext) => ext.name === EXTENSION_NAMES.MENTION)
    let structuredData: StructuredData | undefined
    let textContent = ''

    // Template（模板场景）
    if (hasTemplateExtension) {
      const templateStructuredData = hasMentionExtension
        ? getCombinedStructuredData(editor.value)
        : getTemplateStructuredData(editor.value)
      if (templateStructuredData.length > 0) {
        structuredData = templateStructuredData as StructuredData
      }
      if (hasMentionExtension) {
        textContent = getTextWithTemplates(editor.value, true)
      } else {
        textContent = getTextWithTemplates(editor.value)
      }
    }
    // Mention（提及场景）
    else if (hasMentionExtension) {
      const mentionStructuredData = getMentionStructuredData(editor.value)
      if (mentionStructuredData.length > 0) {
        structuredData = mentionStructuredData as StructuredData
      }
      textContent = getTextWithMentions(editor.value)
    }

    // 如果没有扩展，使用默认的纯文本
    if (!hasTemplateExtension && !hasMentionExtension) {
      textContent = getTextFromParagraphs(editor.value)
    }

    const submitExternalPayloads = externalPayloads.value.slice()

    if (submitExternalPayloads.length === 0) {
      emit('submit', textContent, structuredData)
      return
    }

    emit('submit', textContent, structuredData, {
      externalPayloads: submitExternalPayloads,
    })
  }

  // ========================================
  // 4. 初始化模式切换
  // ========================================

  const { currentMode, isAutoSwitching, setMode, checkOverflow } = useModeSwitch(props, editor, editorRef)

  // ========================================
  // 5. 初始化键盘快捷键处理器
  // ========================================

  const keyboardHandlers = useKeyboardShortcuts({
    submitType: computed(() => props.submitType ?? 'enter'),
    canSubmit,
    mode: currentMode,
    submit,
    setMode,
  })

  // ========================================
  // 6. 动态注入键盘处理器（避免二次初始化）
  // ========================================

  watch(
    editor,
    (editorInstance) => {
      if (editorInstance) {
        // 使用 Tiptap 的 setOptions 动态注入键盘处理器
        editorInstance.setOptions({
          editorProps: {
            ...editorInstance.options.editorProps,
            handleKeyDown: (view: EditorView, event: KeyboardEvent) => {
              // 组合输入期间交给 ProseMirror/输入法处理，避免误触发提交或换行
              if (isImeKeyEvent(event, view)) {
                return false
              }

              // 0. 检查插件状态 - 如果建议面板激活或下拉菜单打开，不拦截键盘事件
              const mentionState = MentionPluginKey.getState(view.state)
              const suggestionState = SuggestionPluginKey.getState(view.state)
              const templateDropdownState = TemplateSelectDropdownPluginKey.getState(view.state)

              // 防御性检查：确保插件存在且状态激活
              if (
                (mentionState && mentionState.active) ||
                (suggestionState && suggestionState.active) ||
                (templateDropdownState && templateDropdownState.isOpen)
              ) {
                return false // 让插件/组件处理
              }

              // 1. 检查是否为提交快捷键（优先检查，避免误触发换行）
              if (keyboardHandlers.checkSubmitShortcut(event)) {
                event.preventDefault()
                submit()
                return true
              }

              // 2. 处理换行键
              if (keyboardHandlers.checkNewlineShortcut(event)) {
                event.preventDefault()
                // 如果在单行模式，先切换到多行
                if (currentMode.value === 'single') {
                  setMode('multiple')
                  // 延迟执行换行，确保模式切换完成
                  setTimeout(() => {
                    editorInstance.commands.splitBlock()
                    editorInstance.commands.focus()
                  }, 0)
                } else {
                  editorInstance.commands.splitBlock()
                }
                return true
              }

              return false
            },
          },
        })
      }
    },
    { immediate: true },
  )

  // ========================================
  // 7. 初始化其他功能模块
  // ========================================

  // 自动高度调整
  useAutoSize(currentMode, editorRef, props.autoSize)

  // 监听编辑器内容变化，检查是否需要切换模式
  watch(() => editor.value?.state.doc.content, checkOverflow, { deep: true })

  // ========================================
  // 8. 定义其他方法
  // ========================================

  const focus = () => {
    editor.value?.commands.focus()
  }

  const clear = () => {
    editor.value?.commands.clearContent()
    editor.value?.commands.focus()
    emit('clear')
  }

  const cancel = () => {
    emit('cancel')
  }

  const blur = () => {
    editor.value?.commands.blur()
  }

  const setContent = (content: string) => {
    editor.value?.commands.setContent(content)
  }

  const getContent = () => {
    return editor.value ? getTextFromParagraphs(editor.value) : ''
  }

  // ========================================
  // 9. 自动组装 Context
  // ========================================

  const context: SenderContext = {
    editor,
    editorRef,
    mode: currentMode,
    isAutoSwitching,
    loading: computed(() => props.loading ?? false),
    disabled: computed(() => props.disabled ?? false),
    hasContent,
    alwaysShowSubmit: computed(() => props.alwaysShowSubmit ?? false),
    hasEditorContent,
    canSubmit,
    isOverLimit,
    characterCount,
    maxLength: toRef(props, 'maxLength'),
    size: computed(() => props.size ?? 'normal'),
    showWordLimit: computed(() => props.showWordLimit ?? false),
    clearable: computed(() => props.clearable ?? false),
    defaultActions: toRef(props, 'defaultActions'),
    submitType: computed(() => props.submitType ?? 'enter'),
    stopText: toRef(props, 'stopText'),
    submit,
    clear,
    cancel,
    focus,
    blur,
    setContent,
    getContent,
  }

  // 提供 Context
  provide(SENDER_CONTEXT_KEY, context)
  provide(SENDER_INTERNAL_CONTEXT_KEY, { checkOverflow })
  setupSenderContentRegistration(registerContent)

  // ========================================
  // 10. 返回 Context 和 Expose
  // ========================================

  return {
    context,
    expose: {
      submit,
      clear,
      cancel,
      focus,
      blur,
      setContent,
      getContent,
      editor,
    },
  }
}
