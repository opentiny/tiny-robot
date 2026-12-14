import type { Router } from 'vitepress'
import type { Plugin } from 'vue'
import MultiFrameworkSwitcher from './components/FrameworkSwitcher.vue'
import { createFrameworkState, frameworkStateKey } from './framework-state.js'

export const multiFrameworkDemoClient: Plugin<[Router]> = {
  install(app, router) {
    const state = createFrameworkState()
    let started = false

    app.component('MultiFrameworkSwitcher', MultiFrameworkSwitcher)
    app.provide(frameworkStateKey, {
      ...state,
      start() {
        if (started) return
        started = true

        // Wait for hydration before applying the browser's query string.
        state.restoreFramework()
        window.addEventListener('popstate', state.restoreFramework)

        const previous = router.onAfterRouteChange
        const afterRouteChange = previous ?? router.onAfterRouteChanged
        const syncAfterNavigation: NonNullable<Router['onAfterRouteChange']> = (to) => {
          state.restoreFramework()
          return afterRouteChange?.(to)
        }
        router.onAfterRouteChange = syncAfterNavigation

        app.onUnmount(() => {
          window.removeEventListener('popstate', state.restoreFramework)
          if (router.onAfterRouteChange === syncAfterNavigation) router.onAfterRouteChange = previous
        })
      },
    })
  },
}
