import { ThemeProvider } from '@opentiny/tiny-robot'
import { defineComponent, h, onUnmounted, ref, type Component } from 'vue'
import type { DemoRegistry } from '@opentiny/vitepress-plugin-multi-framework-demo'
import 'vitepress/dist/client/theme-default/styles/vars.css'
import '@opentiny/tiny-robot-style'
import '@opentiny/vue-theme/dark-theme-index.css'
import './preview.css'
import '../theme-provider/theme-demo.css'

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
    vue: async () => withDocsTheme((await import('../.generated/counter/basic/Counter.vue')).default),
    react: () => import('../.generated/counter/basic/Counter').then((module) => module.default),
    angular: () => import('../.angular/counter/basic/counter.component.js').then((module) => module.Counter),
  },
  'theme-provider/Theme.vue': {
    vue: async () => withDocsTheme(await vueExamples['../theme-provider/Theme.vue']()),
    react: () => import('../.generated/theme-provider/theme/Theme').then((module) => module.default),
    angular: () => import('../.angular/theme-provider/theme/theme.component.js').then((module) => module.ThemeExample),
  },
  'theme-provider/ColorMode.vue': {
    vue: async () => withDocsTheme(await vueExamples['../theme-provider/ColorMode.vue']()),
    react: () => import('../.generated/theme-provider/color-mode/ColorMode').then((module) => module.default),
    angular: () =>
      import('../.angular/theme-provider/color-mode/color-mode.component.js').then((module) => module.ColorModeExample),
  },
  'theme-provider/NestedTheme.vue': {
    vue: async () => withDocsTheme(await vueExamples['../theme-provider/NestedTheme.vue']()),
    react: () => import('../.generated/theme-provider/nested/NestedTheme').then((module) => module.default),
    angular: () =>
      import('../.angular/theme-provider/nested/nested-theme.component.js').then((module) => module.NestedThemeExample),
  },
  'theme-provider/Storage.vue': {
    vue: async () => withDocsTheme(await vueExamples['../theme-provider/Storage.vue']()),
    react: () => import('../.generated/theme-provider/storage/Storage').then((module) => module.default),
    angular: () =>
      import('../.angular/theme-provider/storage/storage.component.js').then((module) => module.StorageExample),
  },
}
