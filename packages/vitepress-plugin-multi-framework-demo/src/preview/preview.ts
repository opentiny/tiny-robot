import type { ReactNode } from 'react'
import { frameworks, resolveFramework, type Framework } from '@multi-framework-demo/frameworks'
import { setupPreview, wrapVue } from '@multi-framework-demo/setup'
import type { DemoRegistry } from '../registry'
import { previewStatusMessage } from './status'
import './preview.css'

const query = new URLSearchParams(window.location.search)
const mount = document.querySelector<HTMLElement>('#app')!
document.documentElement.dataset.theme = query.get('theme') === 'dark' ? 'dark' : 'light'

const pageId = document.documentElement.dataset.example
const id = pageId ?? query.get('example')
const failureMessage = '示例加载失败，请刷新页面后重试。'
let loadReported = false

function reportLoad(status: 'failed' | 'ready', framework?: Framework) {
  if (loadReported) return
  loadReported = true
  if (window.parent !== window) {
    window.parent.postMessage({ type: previewStatusMessage, status, framework }, window.location.origin)
  }
}

function reportFailure(error: unknown) {
  console.error(error)
  mount.setAttribute('role', 'alert')
  mount.textContent = failureMessage
  reportLoad('failed')
}

async function findRegistryExample(id: string) {
  const { examples } = await import('@multi-framework-demo/registry')
  return Object.hasOwn(examples, id) ? examples[id] : undefined
}

async function findVueExample(id: string): Promise<DemoRegistry[string] | undefined> {
  const { vueDemos } = await import('@multi-framework-demo/vue-demos')
  if (Object.hasOwn(vueDemos, id)) return { vue: vueDemos[id] }
}

async function findExample(id: string) {
  if (pageId) {
    return document.documentElement.dataset.exampleSource === 'vue' ? findVueExample(id) : findRegistryExample(id)
  }
  if (!id.endsWith('.vue')) return findRegistryExample(id)

  let registered: DemoRegistry[string] | undefined
  try {
    registered = await findRegistryExample(id)
  } catch (error) {
    const vue = await findVueExample(id)
    if (vue) return vue
    throw error
  }
  return registered ?? findVueExample(id)
}

async function mountExample() {
  try {
    setupPreview()
    const example = id ? await findExample(id) : undefined
    if (!example) {
      mount.setAttribute('role', 'status')
      mount.textContent = '找不到此示例。'
      reportLoad('failed')
      return
    }
    const framework = query.get('framework')
    const strict = query.get('strict')
    const allowFallback = strict === 'false' || (strict !== 'true' && !(pageId && framework !== null))
    const requested =
      framework === null || Object.hasOwn(frameworks, framework) ? resolveFramework(framework) : undefined
    const available =
      requested && example[requested]
        ? requested
        : allowFallback
          ? (Object.keys(frameworks) as Framework[]).find((key) => example[key])
          : undefined
    switch (available) {
      case 'react': {
        const [{ Component, createElement, useEffect }, { createRoot }, component] = await Promise.all([
          import('react'),
          import('react-dom/client'),
          example.react!(),
        ])
        class DemoBoundary extends Component<{ children?: ReactNode }, { failed: boolean }> {
          state = { failed: false }

          static getDerivedStateFromError() {
            return { failed: true }
          }

          componentDidCatch(error: unknown) {
            console.error(error)
            reportLoad('failed')
          }

          render() {
            return this.state.failed ? createElement('p', { role: 'alert' }, failureMessage) : this.props.children
          }
        }
        function ReactDemo() {
          useEffect(() => {
            // A child effect can fail before React commits the boundary's fallback.
            const timer = window.setTimeout(() => reportLoad('ready', 'react'), 0)
            return () => window.clearTimeout(timer)
          }, [])
          return createElement(component)
        }
        createRoot(mount).render(createElement(DemoBoundary, null, createElement(ReactDemo)))
        break
      }
      case 'angular': {
        await import('@angular/compiler')
        const [{ ErrorHandler, provideZonelessChangeDetection }, { createApplication }, component] = await Promise.all([
          import('@angular/core'),
          import('@angular/platform-browser'),
          example.angular!(),
        ])
        class DemoErrorHandler extends ErrorHandler {
          handleError(error: unknown) {
            if (loadReported) super.handleError(error)
            else reportFailure(error)
          }
        }
        const app = await createApplication({
          providers: [provideZonelessChangeDetection(), { provide: ErrorHandler, useClass: DemoErrorHandler }],
        })
        app.bootstrap(component, mount)
        reportLoad('ready', available)
        break
      }
      case 'vue': {
        const [{ createApp }, component] = await Promise.all([import('vue'), example.vue!()])
        const app = createApp(await wrapVue(component))
        app.config.errorHandler = reportFailure
        app.mount(mount)
        reportLoad('ready', available)
        break
      }
      default:
        reportFailure(new Error(`示例没有可用入口：${id}`))
    }
  } catch (error) {
    reportFailure(error)
  }
}

if (pageId) {
  // The asset base points to the shared preview directory. Fragment links belong to this page.
  window.addEventListener('click', (event) => {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey
    )
      return
    const link = event.composedPath().find((node) => node instanceof HTMLAnchorElement)
    if (!link || link.hasAttribute('download')) return
    if (link.target && link.target.toLowerCase() !== '_self') return
    const href = link.getAttribute('href')
    if (!href?.startsWith('#')) return

    event.preventDefault()
    window.location.assign(new URL(href, window.location.href).href)
  })
}

// A lazy example can share a Rollup chunk with this entry. Let the entry finish evaluating before waiting for that import.
void mountExample()
