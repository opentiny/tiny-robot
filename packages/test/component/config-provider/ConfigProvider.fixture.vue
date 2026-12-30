<script setup lang="ts">
import { createI18nStore, type I18nSource, type LocalePack } from '@opentiny/tiny-robot-core/i18n'
import TinyRobot, { TrConfigProvider, createTinyRobotConfig, useLocale } from '@opentiny/tiny-robot'
import { createApp, defineComponent, h, onBeforeUnmount, onMounted, shallowRef } from 'vue'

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

onMounted(() => {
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

    <!-- 6. Source initializing locale during subscribe() -->
    <TrConfigProvider :i18n="lazySubscribeSourceA">
      <div data-testid="i18n-provider-lazy-subscribe">
        <LocaleProbe />
      </div>
    </TrConfigProvider>
  </div>
</template>
