/**
 * Mention Suggestion 插件
 *
 * 基于 ProseMirror 插件实现
 * - 监听触发字符输入（可配置，默认为 @）
 * - 过滤匹配的提及项列表
 * - 使用 @floating-ui/dom 定位弹窗
 * - 处理键盘导航和选择
 */

import type { Plugin } from '@tiptap/pm/state'
import type { EditorView } from '@tiptap/pm/view'
import { computePosition, flip, shift, offset, autoUpdate } from '@floating-ui/dom'
import { VueRenderer } from '@tiptap/vue-3'
import type { Editor } from '@tiptap/core'
import { isRef } from 'vue'
import type { Ref } from 'vue'
import { mountSenderPopup, observeLayoutMode } from '../../../shared/overlayHost'
import MentionList from './components/mention-list.vue'
import type { MentionItem } from './types'
import {
  createMentionSuggestionPlugin,
  MentionPluginKey,
  selectMention,
  setMentionIndex,
} from '@opentiny/tiny-robot-core/sender/editor'

interface PluginOptions {
  editor: Editor
  char: string
  items: MentionItem[] | Ref<MentionItem[]>
  allowSpaces: boolean
}

/**
 * 创建 Suggestion 插件
 */
export function createSuggestionPlugin(options: PluginOptions): Plugin {
  const { editor, char, items, allowSpaces } = options

  let component: VueRenderer | null = null
  let popup: HTMLElement | null = null
  let cleanup: (() => void) | null = null
  let stopObservingLayoutMode: (() => void) | null = null

  function positionPopup(view: EditorView): void {
    const referenceElement = view.dom.querySelector('.mention-trigger')

    if (!referenceElement || !popup) return

    mountSenderPopup(popup, referenceElement)
    cleanup?.()
    cleanup = autoUpdate(referenceElement, popup, () => {
      computePosition(referenceElement, popup!, {
        placement: 'bottom-start',
        middleware: [offset(8), flip(), shift({ padding: 8 })],
      }).then((result: { x: number; y: number }) => {
        if (!popup) return

        Object.assign(popup.style, {
          left: `${result.x}px`,
          top: `${result.y}px`,
        })
      })
    })
  }

  return createMentionSuggestionPlugin({
    editor,
    char,
    allowSpaces,
    items: () => (isRef(items) ? items.value : items),
    view() {
      return {
        update(view: EditorView) {
          const state = MentionPluginKey.getState(view.state)

          if (state?.active && state.filteredItems.length > 0) {
            // 创建或更新弹窗
            if (!component) {
              component = new VueRenderer(MentionList, {
                props: {
                  items: state.filteredItems,
                  selectedIndex: state.selectedIndex,
                  onHover: (index: number) => setMentionIndex(view, index),
                  command: (props: { id: string; label: string; value?: string }) => {
                    const item: MentionItem = {
                      id: props.id,
                      label: props.label,
                      value: props.value || '',
                    }
                    selectMention(view, item)
                  },
                },
                editor,
              })

              popup = component.element as HTMLElement
              popup.style.position = 'absolute'
              popup.style.zIndex = '1000'
              mountSenderPopup(popup, view.dom)
              stopObservingLayoutMode = observeLayoutMode(view.dom, () => positionPopup(view))
            } else {
              // 更新 props
              component.updateProps({
                items: state.filteredItems,
                selectedIndex: state.selectedIndex,
              })
            }

            positionPopup(view)
          } else {
            // 销毁弹窗
            if (component) {
              // 销毁组件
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
