import type { Directive } from 'vue'
import { isReactive, watch } from 'vue'
import { bindDropzone } from '@opentiny/tiny-robot-core/dom'
import type { DropzoneBinding } from '../index.type'

interface DropzoneState {
  controller: ReturnType<typeof bindDropzone>
  binding: DropzoneBinding
  stopWatching?: () => void
}

const states = new WeakMap<HTMLElement, DropzoneState>()

function watchReactiveBinding(state: DropzoneState, binding: DropzoneBinding) {
  state.stopWatching?.()
  state.binding = binding
  state.stopWatching = isReactive(binding)
    ? watch(binding, (value) => state.controller.update(value), { deep: true, flush: 'sync' })
    : undefined
}

/**
 * 拖拽区域指令
 * @param el 元素
 * @param binding 绑定
 */
export const vDropzone: Directive<HTMLElement, DropzoneBinding> = {
  /**
   * 挂载指令
   * @param el 元素
   * @param binding 绑定
   */
  mounted(el, binding) {
    const state = { controller: bindDropzone(el, binding.value), binding: binding.value }
    states.set(el, state)
    watchReactiveBinding(state, binding.value)
  },
  updated(el, binding) {
    // 更新指令的配置
    const state = states.get(el)
    if (!state) return

    if (state.binding !== binding.value) watchReactiveBinding(state, binding.value)
    state.controller.update(binding.value)
  },
  /**
   * 卸载指令
   * @param el 元素
   */
  unmounted(el) {
    const state = states.get(el)
    states.delete(el)
    state?.stopWatching?.()
    state?.controller.destroy()
  },
}
