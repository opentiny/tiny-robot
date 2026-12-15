import { useRouter, type Router } from 'vitepress'
import { inject, onMounted, onUnmounted, readonly, ref, type InjectionKey } from 'vue'
import { resolveFramework, type Framework } from './frameworks.js'

type RouteObserver = {
  listeners: Set<() => void>
  detach: () => void
}

const routeObservers = new WeakMap<Router, RouteObserver>()

export function syncFrameworkOnNavigation(router: Router, restoreFramework: () => void) {
  let observer = routeObservers.get(router)
  if (!observer) {
    const listeners = new Set<() => void>()
    const previous = router.onAfterRouteChange
    const afterRouteChange: NonNullable<Router['onAfterRouteChange']> = (to) => {
      for (const listener of listeners) listener()
      return (previous ?? router.onAfterRouteChanged)?.(to)
    }
    observer = {
      listeners,
      detach() {
        if (router.onAfterRouteChange === afterRouteChange) router.onAfterRouteChange = previous
        routeObservers.delete(router)
      },
    }
    routeObservers.set(router, observer)
    router.onAfterRouteChange = afterRouteChange
  }

  const { listeners, detach } = observer
  listeners.add(restoreFramework)
  window.addEventListener('popstate', restoreFramework)
  return () => {
    window.removeEventListener('popstate', restoreFramework)
    listeners.delete(restoreFramework)
    if (!listeners.size) detach()
  }
}

export function createFrameworkState() {
  const framework = ref<Framework>('vue')

  function restoreFramework() {
    framework.value = resolveFramework(new URLSearchParams(window.location.search).get('framework'))
  }

  function selectFramework(selection: Framework) {
    if (selection === framework.value) return false
    const url = new URL(window.location.href)
    url.searchParams.set('framework', selection)
    const entry = { ...window.history.state, scrollPosition: window.scrollY }
    window.history.replaceState(entry, '')
    window.history.pushState(entry, '', url)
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
  const router = useRouter()
  let stopSync: (() => void) | undefined
  const frameworkChange = 'multi-framework-demo:framework-change'

  onMounted(() => {
    state.restoreFramework()
    stopSync = syncFrameworkOnNavigation(router, state.restoreFramework)
    window.addEventListener(frameworkChange, state.restoreFramework)
  })

  onUnmounted(() => {
    stopSync?.()
    window.removeEventListener(frameworkChange, state.restoreFramework)
  })

  return {
    framework: state.framework,
    selectFramework(selection: Framework) {
      if (state.selectFramework(selection)) window.dispatchEvent(new Event(frameworkChange))
    },
  }
}
