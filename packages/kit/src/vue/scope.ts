import { getCurrentInstance, onUnmounted } from 'vue'
import * as VueRuntime from 'vue'

type ScopeRuntime = {
  getCurrentScope?: () => unknown
  onScopeDispose?: (dispose: () => void) => void
  effectScope?: (detached?: boolean) => {
    run: <T>(fn: () => T) => T | undefined
    stop: () => void
  }
}

// These APIs were added after Vue 3.0, so access them dynamically to keep the
// Vue adapter loadable on older Vue versions.
const scopeRuntime = VueRuntime as unknown as ScopeRuntime

export interface DetachedScope {
  readonly detached: boolean
  run<T>(fn: () => T): T
  stop(): void
}

export const createDetachedScope = (): DetachedScope => {
  if (scopeRuntime.effectScope) {
    const scope = scopeRuntime.effectScope(true)
    return {
      detached: true,
      run: <T>(fn: () => T) => scope.run(fn) as T,
      stop: () => scope.stop(),
    }
  }

  return {
    detached: false,
    run: <T>(fn: () => T) => fn(),
    stop: () => undefined,
  }
}

export const registerScopeDispose = (dispose: () => void): void => {
  if (scopeRuntime.getCurrentScope?.() && scopeRuntime.onScopeDispose) {
    scopeRuntime.onScopeDispose(dispose)
    return
  }

  if (getCurrentInstance()) {
    onUnmounted(dispose)
  }
}
