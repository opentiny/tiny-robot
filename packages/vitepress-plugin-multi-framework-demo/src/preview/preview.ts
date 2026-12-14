import type { ReactNode } from 'react'
import { examples } from '@multi-framework-demo/registry'
import { resolveFramework } from '@multi-framework-demo/frameworks'
import './preview.css'

const query = new URLSearchParams(window.location.search)
const mount = document.querySelector<HTMLElement>('#app')!
document.documentElement.dataset.theme = query.get('theme') === 'dark' ? 'dark' : 'light'

const id = query.get('example')
const example = id && Object.hasOwn(examples, id) ? examples[id] : undefined
const failureMessage = '示例加载失败，请刷新页面后重试。'

function reportFailure(error: unknown) {
  console.error(error)
  mount.setAttribute('role', 'alert')
  mount.textContent = failureMessage
}

if (!example) {
  mount.setAttribute('role', 'status')
  mount.textContent = '找不到此示例。'
} else {
  try {
    switch (resolveFramework(query.get('framework'))) {
      case 'react': {
        const [{ Component, createElement }, { createRoot }, component] = await Promise.all([
          import('react'),
          import('react-dom/client'),
          example.react(),
        ])
        class DemoBoundary extends Component<{ children?: ReactNode }, { failed: boolean }> {
          state = { failed: false }

          static getDerivedStateFromError() {
            return { failed: true }
          }

          componentDidCatch(error: unknown) {
            console.error(error)
          }

          render() {
            return this.state.failed ? createElement('p', { role: 'alert' }, failureMessage) : this.props.children
          }
        }
        createRoot(mount).render(createElement(DemoBoundary, null, createElement(component)))
        break
      }
      case 'angular': {
        await import('@angular/compiler')
        const [{ provideZonelessChangeDetection }, { createApplication }, component] = await Promise.all([
          import('@angular/core'),
          import('@angular/platform-browser'),
          example.angular(),
        ])
        const app = await createApplication({ providers: [provideZonelessChangeDetection()] })
        app.bootstrap(component, mount)
        break
      }
      case 'vue': {
        const [{ createApp }, component] = await Promise.all([import('vue'), example.vue()])
        const app = createApp(component)
        app.config.errorHandler = reportFailure
        app.mount(mount)
        break
      }
    }
  } catch (error) {
    reportFailure(error)
  }
}
