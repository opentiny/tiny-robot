import { createI18nStore as createCoreI18nStore } from '@opentiny/tiny-robot-core/i18n'
import * as esm from '../../components/dist/vanilla/index.js'
import esmEnUS from '../../components/dist/vanilla/locales/en-US/index.js'
import esmZhCN from '../../components/dist/vanilla/locales/zh-CN/index.js'
import globalEnURL from '../../components/dist/vanilla/locales/en-US.global.js?url'
import cssURL from '../../components/dist/vanilla/style.css?url'
import umdURL from '../../components/dist/vanilla/vanilla.umd.js?url'
import type {
  QuickAssistEvent,
  QuickAssistInstance,
  QuickAssistOptions,
  VanillaI18nStore,
  VanillaLocaleConfig,
  VanillaLocalePack,
} from '@opentiny/tiny-robot/vanilla'

function trackedStore(store: VanillaI18nStore, hooks: { subscribe?(): void; unsubscribe?(): void }) {
  const listeners = new Set<() => void>()
  return {
    store,
    count: () => listeners.size,
    getSnapshot: () => store.getSnapshot(),
    subscribe(listener: () => void) {
      const stop = store.subscribe(listener)
      listeners.add(listener)
      hooks.subscribe?.()
      return () => {
        stop()
        listeners.delete(listener)
        hooks.unsubscribe?.()
      }
    },
  }
}

declare global {
  interface Window {
    TinyRobotVanillaLocales?: Record<string, VanillaLocalePack>
    localeFixture: {
      configure(config: VanillaLocaleConfig, root?: Document): () => void
      trackedStore: typeof trackedStore
      createStore: typeof esm.createI18nStore
      createCoreStore: typeof createCoreI18nStore
      create(options?: Partial<QuickAssistOptions>): QuickAssistInstance
      loadGlobalEnUS(): Promise<VanillaLocalePack | undefined>
      enUS: VanillaLocalePack
      zhCN: VanillaLocalePack
      events: QuickAssistEvent[]
      instances: QuickAssistInstance[]
      htmlLangObservers(): number
    }
  }
}

const activeObservers = new Map<MutationObserver, { target: Node; options?: MutationObserverInit }>()
const NativeObserver = window.MutationObserver
window.MutationObserver = class extends NativeObserver {
  observe(target: Node, options?: MutationObserverInit) {
    super.observe(target, options)
    activeObservers.set(this, { target, options })
  }
  disconnect() {
    super.disconnect()
    activeObservers.delete(this)
  }
}

async function main() {
  let runtime = esm
  if (new URLSearchParams(location.search).get('entry') === 'umd') {
    await new Promise<void>((resolve, reject) => {
      const script = document.createElement('script')
      script.src = umdURL
      script.onload = () => resolve()
      script.onerror = () => reject(new Error('UMD load failed'))
      document.head.append(script)
    })
    runtime = (window as unknown as { TinyRobotVanilla: typeof esm }).TinyRobotVanilla
  } else {
    await new Promise<void>((resolve, reject) => {
      const link = document.createElement('link')
      link.rel = 'stylesheet'
      link.href = cssURL
      link.onload = () => resolve()
      link.onerror = () => reject(new Error('CSS load failed'))
      document.head.append(link)
    })
  }

  const events: QuickAssistEvent[] = []
  const instances: QuickAssistInstance[] = []

  window.localeFixture = {
    trackedStore,
    configure: runtime.configureVanillaLocale,
    createStore: runtime.createI18nStore as () => VanillaI18nStore,
    createCoreStore: createCoreI18nStore,
    create(overrides: Partial<QuickAssistOptions> = {}) {
      const instance = runtime.createQuickAssist({
        root: document,
        include: ['#scope'],
        adapter: { submit() {} },
        onEvent: (event) => events.push(event),
        ...overrides,
      })
      instances.push(instance)
      return instance
    },
    async loadGlobalEnUS() {
      await new Promise<void>((resolve, reject) => {
        const script = document.createElement('script')
        script.src = globalEnURL
        script.onload = () => resolve()
        script.onerror = () => reject(new Error('Global en-US locale load failed'))
        document.head.append(script)
      })
      return window.TinyRobotVanillaLocales?.['en-US']
    },
    enUS: esmEnUS,
    zhCN: esmZhCN,
    events,
    instances,
    htmlLangObservers: () =>
      [...activeObservers.values()].filter(
        ({ target, options }) =>
          target === document.documentElement &&
          Array.isArray(options?.attributeFilter) &&
          options.attributeFilter.includes('lang'),
      ).length,
  }
}

void main()
