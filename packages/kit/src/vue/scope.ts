import { getCurrentInstance, onUnmounted } from 'vue'
import * as VueRuntime from 'vue'

type ScopeRuntime = {
  getCurrentScope?: () => unknown
  onScopeDispose?: (dispose: () => void) => void
}

// These APIs were added after Vue 3.0, so access them dynamically to keep the
// Vue adapter loadable on older Vue versions.
const scopeRuntime = VueRuntime as unknown as ScopeRuntime

export const registerScopeDispose = (dispose: () => void): void => {
  if (scopeRuntime.getCurrentScope?.() && scopeRuntime.onScopeDispose) {
    scopeRuntime.onScopeDispose(dispose)
    return
  }

  if (getCurrentInstance()) {
    onUnmounted(dispose)
  }
}
