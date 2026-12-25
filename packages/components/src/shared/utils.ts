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
