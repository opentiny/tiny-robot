<script setup lang="ts">
import { createI18nStore, type I18nSource, type LocalePack } from '@opentiny/tiny-robot-core/i18n'
import TinyRobot, { TrConfigProvider, createTinyRobotConfig, useLocale } from '@opentiny/tiny-robot'
import { createApp, defineComponent, h, nextTick, onBeforeUnmount, onMounted, onUnmounted, shallowRef } from 'vue'

const sampleZhCN: LocalePack = Object.freeze({
  locale: 'zh-CN',
  messages: Object.freeze({
    sample: Object.freeze({
      placeholder: '选择模型',
      searchPlaceholder: '搜索模型',
    }),
  }),
})

const sampleEnUS: LocalePack = Object.freeze({
  locale: 'en-US',
  messages: Object.freeze({
    sample: Object.freeze({
      placeholder: 'Select model',
      searchPlaceholder: 'Search models',
    }),
  }),
})

const LocaleProbe = defineComponent({
  name: 'LocaleProbe',
  setup() {
    const locale = useLocale()
    return () =>
      h(
        'div',
        {
          class: 'locale-probe',
          lang: locale.domLang.value,
          dir: locale.domDir.value,
        },
        [
          h('span', { class: 'probe-locale' }, locale.locale.value),
          h('span', { class: 'probe-placeholder' }, locale.t('sample.placeholder')),
          h('span', { class: 'probe-search' }, locale.t('sample.searchPlaceholder')),
        ],
      )
  },
})

const currentLocale = shallowRef<'zh-CN' | 'en-US'>('zh-CN')
const currentDir = shallowRef<'inherit' | 'rtl' | 'ltr'>('inherit')

const externalStore = createI18nStore({
  locale: 'en-US',
  locales: [sampleZhCN, sampleEnUS],
})
const lazySubscribeInnerA = createI18nStore({
  locale: 'zh-CN',
  locales: [sampleZhCN, sampleEnUS],
})
const lazySubscribeSourceA: I18nSource = {
  getSnapshot: () => lazySubscribeInnerA.getSnapshot(),
  subscribe: (listener) => {
    lazySubscribeInnerA.setLocale('en-US')
    return lazySubscribeInnerA.subscribe(listener)
  },
}
const lazySubscribeInnerB = createI18nStore({
  locale: 'zh-CN',
  locales: [sampleZhCN, sampleEnUS],
})
const lazySubscribeSourceB: I18nSource = {
  getSnapshot: () => lazySubscribeInnerB.getSnapshot(),
  subscribe: (listener) => {
    lazySubscribeInnerB.setLocale('en-US')
    return lazySubscribeInnerB.subscribe(listener)
  },
}
const mountExternal = shallowRef(true)
const externalAfterUnmount = shallowRef('')

const appUseHostA = shallowRef<HTMLElement | null>(null)
const appUseHostB = shallowRef<HTMLElement | null>(null)
const appUseHostC = shallowRef<HTMLElement | null>(null)
const pluginLifecycleReport = shallowRef('')
let subAppA: ReturnType<typeof createApp> | null = null
let subAppB: ReturnType<typeof createApp> | null = null
let subAppC: ReturnType<typeof createApp> | null = null

function toggleLocale() {
  currentLocale.value = currentLocale.value === 'zh-CN' ? 'en-US' : 'zh-CN'
}

function toggleDir() {
  currentDir.value = currentDir.value === 'inherit' ? 'rtl' : 'inherit'
}

function switchExternalAndCheck() {
  externalStore.setLocale('zh-CN')
  externalAfterUnmount.value = externalStore.getSnapshot().t('sample.placeholder')
}

onMounted(async () => {
  if (appUseHostA.value) {
    subAppA = createApp({
      render: () => h(LocaleProbe),
    })
    subAppA.use(TinyRobot, { locale: sampleEnUS })
    subAppA.mount(appUseHostA.value)
  }

  if (appUseHostB.value) {
    subAppB = createApp({
      render: () => h(LocaleProbe),
    })
    subAppB.use(createTinyRobotConfig({ locale: sampleZhCN, messages: { sample: { placeholder: '插件自定义' } } }))
    subAppB.mount(appUseHostB.value)
  }

  if (appUseHostC.value) {
    subAppC = createApp({
      render: () => h(LocaleProbe),
    })
    subAppC.use(createTinyRobotConfig({ i18n: lazySubscribeSourceB }))
    subAppC.mount(appUseHostC.value)
  }

  // Verify plugin unmount still executes root onUnmounted & clears DOM even if unsubscribe throws,
  // and failed mount (throwing getSnapshot after subscribe) cleans up its subscription.
  const unmountHost = document.createElement('div')
  let rootUnmounted = false
  let throwingUnsubCalls = 0
  let unmountThrew = false
  const throwUnsubSource: I18nSource = {
    getSnapshot: () => externalStore.getSnapshot(),
    subscribe: () => () => {
      throwingUnsubCalls += 1
      throw new Error('unsubscribe failed')
    },
  }
  const unmountApp = createApp(
    defineComponent({
      setup() {
        onUnmounted(() => {
          rootUnmounted = true
        })
        return () => h('span', 'mounted-root')
      },
    }),
  )
  unmountApp.use(createTinyRobotConfig({ i18n: throwUnsubSource }))
  unmountApp.mount(unmountHost)
  try {
    unmountApp.unmount()
  } catch {
    unmountThrew = true
  }
  await nextTick()
  const containerCleared = unmountHost.innerHTML === ''

  // Normal unmount unsubscribes exactly once
  let normalUnsubCalls = 0
  const normalSource: I18nSource = {
    getSnapshot: () => externalStore.getSnapshot(),
    subscribe: () => () => {
      normalUnsubCalls += 1
    },
  }
  const normalHost = document.createElement('div')
  const normalApp = createApp({ render: () => h('span', 'normal') })
  normalApp.use(createTinyRobotConfig({ i18n: normalSource }))
  normalApp.mount(normalHost)
  normalApp.unmount()
  normalApp.unmount()

  // Failed mount when getSnapshot() throws after subscribe() releases the listener
  let failedMountListeners = 0
  let mountThrew = false
  const failSnapSource: I18nSource = {
    getSnapshot: () => {
      throw new Error('snapshot failed on mount')
    },
    subscribe: (listener) => {
      failedMountListeners += 1
      // Synchronous notification during subscribe must not leak before unsub is saved
      listener()
      return () => {
        failedMountListeners -= 1
      }
    },
  }
  const failHost = document.createElement('div')
  const failApp = createApp({ render: () => h('span', 'fail') })
  failApp.use(createTinyRobotConfig({ i18n: failSnapSource }))
  try {
    failApp.mount(failHost)
  } catch {
    mountThrew = true
  }

  // Retrying mount after a failed first subscribe() still subscribes reactively and cleans up on unmount
  const retryStore = createI18nStore({
    locale: 'zh-CN',
    locales: [sampleZhCN, { locale: 'fr-FR', messages: { sample: { placeholder: 'Choisir un modèle' } } }],
  })
  let retryAttempts = 0
  let retryListeners = 0
  let firstRetryThrew = false
  const retrySource: I18nSource = {
    getSnapshot: () => retryStore.getSnapshot(),
    subscribe: (listener) => {
      retryAttempts += 1
      if (retryAttempts === 1) {
        throw new Error('first subscribe failed')
      }
      retryListeners += 1
      const unsub = retryStore.subscribe(listener)
      return () => {
        retryListeners -= 1
        unsub()
      }
    },
  }
  const retryHost = document.createElement('div')
  const retryApp = createApp({ render: () => h(LocaleProbe) })
  retryApp.use(createTinyRobotConfig({ i18n: retrySource }))
  try {
    retryApp.mount(retryHost)
  } catch {
    firstRetryThrew = true
  }
  const retryListenersAfterFail = retryListeners
  retryApp.mount(retryHost)
  retryStore.setLocale('fr-FR')
  await nextTick()
  const retryUpdatedText = retryHost.querySelector('.probe-placeholder')?.textContent?.trim() ?? ''
  retryApp.unmount()
  const retryListenersAfterUnmount = retryListeners
  retryStore.dispose()

  pluginLifecycleReport.value = JSON.stringify({
    rootUnmounted,
    unmountThrew,
    throwingUnsubCalls,
    containerCleared,
    normalUnsubCalls,
    mountThrew,
    failedMountListeners,
    firstRetryThrew,
    retryListenersAfterFail,
    retryUpdatedText,
    retryListenersAfterUnmount,
  })
})

onBeforeUnmount(() => {
  subAppA?.unmount()
  subAppB?.unmount()
  subAppC?.unmount()
  externalStore.dispose()
  lazySubscribeInnerA.dispose()
  lazySubscribeInnerB.dispose()
})
</script>

<template>
  <div>
    <!-- 1. No ConfigProvider: default zh-CN, zero lang/dir attributes -->
    <div data-testid="i18n-default">
      <LocaleProbe />
    </div>

    <!-- 2. Dynamic ConfigProvider with locale & dir toggling -->
    <button type="button" data-testid="toggle-locale" @click="toggleLocale">Toggle Locale: {{ currentLocale }}</button>
    <button type="button" data-testid="toggle-dir" @click="toggleDir">Toggle Dir: {{ currentDir }}</button>
    <TrConfigProvider :locale="currentLocale" :locales="[sampleZhCN, sampleEnUS]" :dir="currentDir">
      <div data-testid="i18n-dynamic">
        <LocaleProbe />
      </div>

      <!-- Nested messages-only override inherits parent locale -->
      <TrConfigProvider :messages="{ sample: { placeholder: 'Nested Override' } }">
        <div data-testid="i18n-nested-messages">
          <LocaleProbe />
        </div>
      </TrConfigProvider>

      <!-- Nested explicit locale locks subtree -->
      <TrConfigProvider locale="zh-CN">
        <div data-testid="i18n-nested-locked">
          <LocaleProbe />
        </div>
      </TrConfigProvider>
    </TrConfigProvider>

    <!-- 3. Messages-only top-level provider does not write lang or dir -->
    <TrConfigProvider :messages="{ sample: { placeholder: 'Only Messages' } }">
      <div data-testid="i18n-messages-only">
        <LocaleProbe />
      </div>
    </TrConfigProvider>

    <!-- 4. External I18nSource unmount does not dispose store -->
    <button type="button" data-testid="toggle-external-mount" @click="mountExternal = !mountExternal">
      Toggle External
    </button>
    <button type="button" data-testid="check-external-alive" @click="switchExternalAndCheck">
      Check External Alive
    </button>
    <output data-testid="external-alive-output">{{ externalAfterUnmount }}</output>
    <TrConfigProvider v-if="mountExternal" :i18n="externalStore">
      <div data-testid="i18n-external">
        <LocaleProbe />
      </div>
    </TrConfigProvider>

    <!-- 5. app.use(TinyRobot, options) and createTinyRobotConfig isolated per Vue app -->
    <div ref="appUseHostA" data-testid="i18n-app-use" />
    <div ref="appUseHostB" data-testid="i18n-create-config" />
    <div ref="appUseHostC" data-testid="i18n-plugin-lazy-subscribe" />
    <output data-testid="i18n-plugin-lifecycle">{{ pluginLifecycleReport }}</output>

    <!-- 6. Source initializing locale during subscribe() -->
    <TrConfigProvider :i18n="lazySubscribeSourceA">
      <div data-testid="i18n-provider-lazy-subscribe">
        <LocaleProbe />
      </div>
    </TrConfigProvider>
  </div>
</template>
