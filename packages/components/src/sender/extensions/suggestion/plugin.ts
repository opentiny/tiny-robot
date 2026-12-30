/**
 * Suggestion ProseMirror 插件
 *
 * 实现建议列表的显示、过滤、选中等核心逻辑
 */

import type { Plugin } from '@tiptap/pm/state'
import type { EditorView } from '@tiptap/pm/view'
import { VueRenderer } from '@tiptap/vue-3'
import { computePosition, flip, shift, offset, autoUpdate } from '@floating-ui/dom'
import type { Editor } from '@tiptap/core'
import { mountSenderPopup, observeLayoutMode } from '../../../shared/overlayHost'
import SuggestionList from './suggestion-list.vue'
import type { SuggestionOptions, SenderSuggestionItem } from './types'
import {
  createSenderSuggestionPlugin,
  EXTENSION_NAMES,
  selectSuggestion,
  setSuggestionIndex,
  SuggestionPluginKey,
} from '@opentiny/tiny-robot-core/sender/editor'

/**
 * 插件配置接口
 */
interface PluginOptions extends SuggestionOptions {
  editor: Editor
}

/**
 * 创建 Suggestion 插件
 *
 * @param options - 插件配置
 * @returns ProseMirror 插件
 */
export function createSuggestionPlugin(options: PluginOptions): Plugin {
  const {
    editor,
    activeSuggestionKeys = ['Enter'],
    popupWidth = 400,
    showAutoComplete = true,
    filterFn,
    onSelect,
  } = options

  let component: VueRenderer | null = null
  let popup: HTMLElement | null = null
  let cleanup: (() => void) | null = null
  let stopObservingLayoutMode: (() => void) | null = null

  /**
   * 获取当前的 suggestions（动态从 editor 的 extensionManager 中获取）
   */
  function getCurrentSuggestions(): SenderSuggestionItem[] {
    const suggestionExtension = editor.extensionManager.extensions.find(
      (ext) => ext.name === EXTENSION_NAMES.SUGGESTION,
    )
    const options = suggestionExtension?.options
    const items = options?.items || options?.suggestions || []

    // 处理 Ref (简单的 value 检查，避免引入 vue 依赖导致类型问题)
    if (items && typeof items === 'object' && 'value' in items) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      return (items as any).value
    }

    return items as SenderSuggestionItem[]
  }

  /**
   * 定位弹窗
   */
  function positionPopup(view: EditorView, popup: HTMLElement) {
    // 清理旧的自动更新
    cleanup?.()

    // 查找编辑器包装容器（tr-sender-editor-wrapper）
    const editorWrapper = view.dom.closest('.tr-sender')
    const referenceElement = (editorWrapper as HTMLElement) || view.dom

    mountSenderPopup(popup, referenceElement)

    // 计算弹窗宽度（基于输入框宽度）
    const calculatePopupWidth = (): string => {
      if (typeof popupWidth === 'number') {
        return `${popupWidth}px`
      }

      // 如果是百分比或 '100%'，基于 referenceElement 的宽度计算
      if (typeof popupWidth === 'string') {
        if (popupWidth.endsWith('%')) {
          const percentage = parseFloat(popupWidth) / 100
          const referenceWidth = referenceElement.offsetWidth
          return `${referenceWidth * percentage}px`
        }
        return popupWidth
      }

      return '400px' // 默认值
    }

    // 设置自动更新
    cleanup = autoUpdate(referenceElement, popup, () => {
      computePosition(referenceElement, popup, {
        placement: 'top-start',
        middleware: [
          offset(8),
          flip({
            fallbackPlacements: ['bottom-start', 'top-start'],
          }),
          shift({ padding: 8 }),
        ],
      }).then(({ x, y }) => {
        // 设置定位和宽度样式
        popup.style.position = 'absolute'
        popup.style.left = `${x}px`
        popup.style.top = `${y}px`
        popup.style.zIndex = '2000'
        popup.style.width = calculatePopupWidth() // 基于输入框宽度计算
      })
    })
  }

  return createSenderSuggestionPlugin({
    editor,
    items: getCurrentSuggestions,
    activeSuggestionKeys,
    showAutoComplete,
    filterFn,
    onSelect,
    view() {
      return {
        update(view: EditorView) {
          const state = SuggestionPluginKey.getState(view.state)

          if (state?.active && state.filteredSuggestions.length > 0) {
            // 创建或更新弹窗
            if (!component) {
              component = new VueRenderer(SuggestionList, {
                props: {
                  show: state.active && state.filteredSuggestions.length > 0,
                  suggestions: state.filteredSuggestions,
                  popupStyle: {
                    // 宽度在 computePosition 回调中动态设置，这里只设置 maxWidth
                    maxWidth: '100%',
                  },
                  activeKeyboardIndex: state.selectedIndex,
                  activeMouseIndex: -1,
                  inputValue: state.query,
                  onSelect: (item: SenderSuggestionItem) => {
                    selectSuggestion(view, editor, item, onSelect)
                  },
                  onMouseEnter: (index: number) => {
                    setSuggestionIndex(view, index)
                  },
                },
                editor,
              })

              popup = component.element as HTMLElement
              mountSenderPopup(popup, view.dom)
              stopObservingLayoutMode = observeLayoutMode(view.dom, () => {
                if (popup) positionPopup(view, popup)
              })
            } else {
              // 更新 props
              component.updateProps({
                show: state.active && state.filteredSuggestions.length > 0,
                suggestions: state.filteredSuggestions,
                popupStyle: {
                  // 宽度在 computePosition 回调中动态设置，这里只设置 maxWidth
                  maxWidth: '100%',
                },
                activeKeyboardIndex: state.selectedIndex,
                inputValue: state.query,
              })
            }

            // 定位弹窗
            if (popup) {
              positionPopup(view, popup)
            }
          } else {
            // 销毁弹窗
            if (component) {
              stopObservingLayoutMode?.()
              stopObservingLayoutMode = null
              cleanup?.()
              cleanup = null
              component.destroy()
              component = null
            }
            if (popup) {
              popup.remove()
              popup = null
            }
          }
        },

        destroy() {
          stopObservingLayoutMode?.()
          cleanup?.()
          component?.destroy()
          popup?.remove()
        },
      }
    },
  })
}
