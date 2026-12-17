import { ThemeProvider } from '@opentiny/tiny-robot'
import { defineComponent, h, onUnmounted, ref, type Component } from 'vue'
import type { DemoRegistry } from '@opentiny/vitepress-plugin-multi-framework-demo'
import 'vitepress/dist/client/theme-default/styles/vars.css'
import '@opentiny/tiny-robot-style'
import '@opentiny/vue-theme/dark-theme-index.css'
import './preview.css'

function withDocsTheme(component: Component) {
  return defineComponent({
    setup() {
      const root = document.documentElement
      const colorMode = ref<'dark' | 'light'>('light')
      function syncTheme() {
        colorMode.value = root.dataset.theme === 'dark' ? 'dark' : 'light'
      }
      function syncViewport() {
        root.style.setProperty('--docs-viewport-height', `${window.parent.innerHeight}px`)
      }
      syncTheme()
      syncViewport()
      window.parent.addEventListener('resize', syncViewport)
      const stopSyncingViewport = () => window.parent.removeEventListener('resize', syncViewport)
      window.addEventListener('pagehide', stopSyncingViewport, { once: true })
      const observer = new MutationObserver(syncTheme)
      observer.observe(root, { attributes: true, attributeFilter: ['data-theme'] })
      onUnmounted(() => {
        observer.disconnect()
        stopSyncingViewport()
        window.removeEventListener('pagehide', stopSyncingViewport)
      })

      return () => h(ThemeProvider, { colorMode: colorMode.value }, () => h(component))
    },
  })
}

const vueExamples = import.meta.glob<Component>('../**/*.vue', { import: 'default' })

export const examples: DemoRegistry = {
  ...Object.fromEntries(
    Object.entries(vueExamples).map(([path, load]) => [
      path.slice(3),
      { vue: async () => withDocsTheme(await load()) },
    ]),
  ),
  'multi-framework-counter': {
    vue: async () => withDocsTheme((await import('./.generated/counter/basic/Counter.vue')).default),
    react: () => import('./.generated/counter/basic/Counter').then((module) => module.default),
    angular: () => import('./.angular/counter/basic/counter.component.js').then((module) => module.Counter),
  },
  'icon-button-basic': {
    vue: async () => withDocsTheme((await import('./.generated/icon-button/basic/IconButton.vue')).default),
    react: () => import('./.generated/icon-button/basic/IconButton').then((module) => module.default),
    angular: () =>
      import('./.angular/icon-button/basic/icon-button.component.js').then((module) => module.IconButtonExample),
  },
  'theme-provider-basic': {
    vue: async () => withDocsTheme((await import('./.generated/theme-provider/basic/ThemeProvider.vue')).default),
    react: () => import('./.generated/theme-provider/basic/ThemeProvider').then((module) => module.default),
    angular: () =>
      import('./.angular/theme-provider/basic/theme-provider.component.js').then(
        (module) => module.ThemeProviderExample,
      ),
  },
}
