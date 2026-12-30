import { usePointer, UsePointerReturn } from '@vueuse/core'

export { toCssUnit } from '@opentiny/tiny-robot-core/icon-button'

// TODO safari not support getSelection from shadowdom
export function getSelectionFromTarget(target?: HTMLElement) {
  if (!target) return window.getSelection()

  const rootNode = target.getRootNode()
  if (rootNode instanceof ShadowRoot) {
    return (rootNode as Partial<Pick<Window, 'getSelection'>>).getSelection?.() || window.getSelection()
  }
  return window.getSelection()
}

export function isShadowDOM(target: HTMLElement) {
  const rootNode = target.getRootNode()
  return rootNode instanceof ShadowRoot
}

let pointer: UsePointerReturn | null = null
export function useGlobalPointer() {
  if (!pointer) {
    pointer = usePointer()
  }
  return { x: pointer.x, y: pointer.y }
}

/** 滚动容器上的内部事件：组件代替用户使容器上滚前派发，useAutoScroll 据此停止跟随 */
export { USER_SCROLL_UP_EVENT } from '@opentiny/tiny-robot-core/dom'
