import type { Router } from 'vitepress'
import type { Plugin } from 'vue'
import MultiFrameworkSwitcher from './components/FrameworkSwitcher.vue'
import { createFrameworkState, frameworkStateKey, syncFrameworkOnNavigation } from './framework-state.js'

export { default as PlaygroundIcon } from './components/PlaygroundIcon.vue'
export { default as MultiFrameworkExamplePreview } from './components/ExamplePreview.vue'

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
        app.onUnmount(syncFrameworkOnNavigation(router, state.restoreFramework))
      },
    })
  },
}
