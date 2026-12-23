import { ThemeProvider } from '@opentiny/tiny-robot'
import { defineComponent, h, onUnmounted, ref, type Component } from 'vue'
import type { DemoRegistry } from '@opentiny/vitepress-plugin-multi-framework-demo'
import 'vitepress/dist/client/theme-default/styles/vars.css'
import '@opentiny/tiny-robot-style'
import '@opentiny/vue-theme/dark-theme-index.css'
import './preview.css'

// The preview iframe sets data-theme at startup and on theme switches.
const colorMode = ref<'dark' | 'light'>('light')
if (typeof document !== 'undefined') {
  const root = document.documentElement
  const syncColorMode = () => {
    colorMode.value = root.dataset.theme === 'dark' ? 'dark' : 'light'
    root.dataset.trColorMode = colorMode.value
  }
  syncColorMode()
  const themeObserver = new MutationObserver(syncColorMode)
  themeObserver.observe(root, { attributes: true, attributeFilter: ['data-theme'] })
  if (import.meta.hot) import.meta.hot.dispose(() => themeObserver.disconnect())
}

function withDocsTheme(component: Component) {
  return defineComponent({
    setup() {
      function syncViewport() {
        document.documentElement.style.setProperty('--docs-viewport-height', `${window.parent.innerHeight}px`)
      }
      syncViewport()
      window.parent.addEventListener('resize', syncViewport)
      const stopSyncingViewport = () => window.parent.removeEventListener('resize', syncViewport)
      window.addEventListener('pagehide', stopSyncingViewport, { once: true })
      onUnmounted(() => {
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
  'anchor-basic': {
    vue: async () => withDocsTheme((await import('./.generated/anchor/basic/Demo.vue')).default),
    react: () => import('./.generated/anchor/basic/Demo').then((module) => module.default),
    angular: () => import('./.angular/anchor/basic/demo.component.js').then((module) => module.Demo),
  },
  'anchor-search': {
    vue: async () => withDocsTheme((await import('./.generated/anchor/search/Demo.vue')).default),
    react: () => import('./.generated/anchor/search/Demo').then((module) => module.default),
    angular: () => import('./.angular/anchor/search/demo.component.js').then((module) => module.Demo),
  },
  'drag-overlay-basic': {
    vue: async () => withDocsTheme((await import('./.generated/drag-overlay/basic/Demo.vue')).default),
    react: () => import('./.generated/drag-overlay/basic/Demo').then((module) => module.default),
    angular: () => import('./.angular/drag-overlay/basic/demo.component.js').then((module) => module.Demo),
  },
  'multi-framework-counter': {
    vue: async () => withDocsTheme((await import('./.generated/counter/basic/Counter.vue')).default),
    react: () => import('./.generated/counter/basic/Counter').then((module) => module.default),
    angular: () => import('./.angular/counter/basic/counter.component.js').then((module) => module.Counter),
  },
  'model-selector-basic': {
    vue: async () => withDocsTheme((await import('./.generated/model-selector/basic/Demo.vue')).default),
    react: () => import('./.generated/model-selector/basic/Demo').then((module) => module.default),
    angular: () => import('./.angular/model-selector/basic/demo.component.js').then((module) => module.Demo),
  },
  'model-selector-search-and-group': {
    vue: async () => withDocsTheme((await import('./.generated/model-selector/search-and-group/Demo.vue')).default),
    react: () => import('./.generated/model-selector/search-and-group/Demo').then((module) => module.default),
    angular: () => import('./.angular/model-selector/search-and-group/demo.component.js').then((module) => module.Demo),
  },
  'model-selector-reasoning-effort': {
    vue: async () => withDocsTheme((await import('./.generated/model-selector/reasoning-effort/Demo.vue')).default),
    react: () => import('./.generated/model-selector/reasoning-effort/Demo').then((module) => module.default),
    angular: () => import('./.angular/model-selector/reasoning-effort/demo.component.js').then((module) => module.Demo),
  },
  'model-selector-variants': {
    vue: async () => withDocsTheme((await import('./.generated/model-selector/variants/Demo.vue')).default),
    react: () => import('./.generated/model-selector/variants/Demo').then((module) => module.default),
    angular: () => import('./.angular/model-selector/variants/demo.component.js').then((module) => module.Demo),
  },
  'model-selector-trigger-text': {
    vue: async () => withDocsTheme((await import('./.generated/model-selector/trigger-text/Demo.vue')).default),
    react: () => import('./.generated/model-selector/trigger-text/Demo').then((module) => module.default),
    angular: () => import('./.angular/model-selector/trigger-text/demo.component.js').then((module) => module.Demo),
  },
  'model-selector-icon-trigger': {
    vue: async () => withDocsTheme((await import('./.generated/model-selector/icon-trigger/Demo.vue')).default),
    react: () => import('./.generated/model-selector/icon-trigger/Demo').then((module) => module.default),
    angular: () => import('./.angular/model-selector/icon-trigger/demo.component.js').then((module) => module.Demo),
  },
  'model-selector-slots': {
    vue: async () => withDocsTheme((await import('./.generated/model-selector/slots/Demo.vue')).default),
    react: () => import('./.generated/model-selector/slots/Demo').then((module) => module.default),
    angular: () => import('./.angular/model-selector/slots/demo.component.js').then((module) => module.Demo),
  },
  'model-selector-controlled': {
    vue: async () => withDocsTheme((await import('./.generated/model-selector/controlled/Demo.vue')).default),
    react: () => import('./.generated/model-selector/controlled/Demo').then((module) => module.default),
    angular: () => import('./.angular/model-selector/controlled/demo.component.js').then((module) => module.Demo),
  },
}
