import { ThemeProvider } from '@opentiny/tiny-robot'
import { defineComponent, h, onUnmounted, ref, type Component } from 'vue'
import 'vitepress/dist/client/theme-default/styles/vars.css'
import '@opentiny/tiny-robot-style'
import '@opentiny/vue-theme/dark-theme-index.css'
import './preview.css'

export function setupPreview() {
  const root = document.documentElement
  const syncColorMode = () => {
    root.dataset.trColorMode = root.dataset.theme === 'dark' ? 'dark' : 'light'
  }
  syncColorMode()
  new MutationObserver(syncColorMode).observe(root, { attributes: true, attributeFilter: ['data-theme'] })
}

export function wrapVue(component: Component) {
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
