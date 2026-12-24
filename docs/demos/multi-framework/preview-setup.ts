import { ThemeProvider } from '@opentiny/tiny-robot'
import { defineComponent, h, onUnmounted, ref, type Component } from 'vue'
import 'vitepress/dist/client/theme-default/styles/vars.css'
import '@opentiny/tiny-robot-style'
import '@opentiny/vue-theme/dark-theme-index.css'
import './preview.css'

const colorMode = ref<'dark' | 'light'>('light')

export function setupPreview() {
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

export function wrapVue(component: Component) {
  return defineComponent({
    setup() {
      const root = document.documentElement
      function syncViewport() {
        root.style.setProperty('--docs-viewport-height', `${window.parent.innerHeight}px`)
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
