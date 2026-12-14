import { inject, onMounted, onUnmounted, readonly, ref, type InjectionKey } from 'vue'
import { resolveFramework, type Framework } from './frameworks.js'

export function createFrameworkState() {
  const framework = ref<Framework>('vue')

  function restoreFramework() {
    framework.value = resolveFramework(new URLSearchParams(window.location.search).get('framework'))
  }

  function selectFramework(selection: Framework) {
    if (selection === framework.value) return false
    const url = new URL(window.location.href)
    url.searchParams.set('framework', selection)
    window.history.pushState(window.history.state, '', url)
    framework.value = selection
    return true
  }

  return { framework: readonly(framework), restoreFramework, selectFramework }
}

type SharedFrameworkState = ReturnType<typeof createFrameworkState> & { start: () => void }

export const frameworkStateKey: InjectionKey<SharedFrameworkState> = Symbol('multi-framework-demo:framework')

export function useSharedFramework() {
  const state = inject(frameworkStateKey, null)
  if (state) onMounted(state.start)
  return state
}

export function useStandaloneFramework() {
  const state = createFrameworkState()
  const frameworkChange = 'multi-framework-demo:framework-change'

  onMounted(() => {
    state.restoreFramework()
    window.addEventListener('popstate', state.restoreFramework)
    window.addEventListener(frameworkChange, state.restoreFramework)
  })

  onUnmounted(() => {
    window.removeEventListener('popstate', state.restoreFramework)
    window.removeEventListener(frameworkChange, state.restoreFramework)
  })

  return {
    framework: state.framework,
    selectFramework(selection: Framework) {
      if (state.selectFramework(selection)) window.dispatchEvent(new Event(frameworkChange))
    },
  }
}
