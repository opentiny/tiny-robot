<script setup lang="ts">
import { createI18nStore, type I18nSource } from '@opentiny/tiny-robot-core/i18n'
import enUS from '@opentiny/tiny-robot/locales/en-US'
import zhCN from '@opentiny/tiny-robot/locales/zh-CN'
import TinyRobot, {
  TrConfigProvider,
  TrModelSelector,
  createTinyRobotConfig,
  useLocale,
  type ModelSelectorOption,
} from '@opentiny/tiny-robot'
import { createApp, defineComponent, h, onBeforeUnmount, onMounted, shallowRef } from 'vue'

const models: readonly ModelSelectorOption[] = [
  { id: 'alpha', label: 'Alpha model', description: 'Fast model' },
  { id: 'beta', label: 'Beta model', description: 'Reasoning model' },
]

const PartialLocaleProbe = defineComponent({
  setup() {
    const locale = useLocale()
    return () =>
      h(
        'output',
        { 'data-testid': 'i18n-partial-public-locale' },
        JSON.stringify([
          locale.t('modelSelector.placeholder'),
          locale.t('modelSelector.searchPlaceholder'),
          locale.t('modelSelector.emptyText'),
        ]),
      )
  },
})

const currentLocale = shallowRef<'zh-CN' | 'en-US'>('zh-CN')
const currentDir = shallowRef<'inherit' | 'rtl' | 'ltr'>('inherit')

const partialStore = createI18nStore({
  defaultPacks: [{ locale: 'zh-CN', messages: { app: { title: '名称' }, modelSelector: { searchPlaceholder: '' } } }],
  missingKeyBehavior: 'throw',
})
const externalStore = createI18nStore({
  locale: 'en-US',
  locales: [zhCN, enUS],
})
const lazySubscribeInnerA = createI18nStore({
  locale: 'zh-CN',
  locales: [zhCN, enUS],
})
const lazySubscribeSourceA: I18nSource = {
  getSnapshot: () => lazySubscribeInnerA.getSnapshot(),
  subscribe: (listener) => {
    // Initialize locale during subscribe() before registering listener
    lazySubscribeInnerA.setLocale('en-US')
    return lazySubscribeInnerA.subscribe(listener)
  },
}
const lazySubscribeInnerB = createI18nStore({
  locale: 'zh-CN',
  locales: [zhCN, enUS],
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
  externalAfterUnmount.value = externalStore.getSnapshot().t('modelSelector.placeholder')
}

onMounted(() => {
  if (appUseHostA.value) {
    subAppA = createApp({
      render: () => h(TrModelSelector, { models, searchable: true }),
    })
    subAppA.use(TinyRobot, { locale: enUS })
    subAppA.mount(appUseHostA.value)
  }

  if (appUseHostB.value) {
    subAppB = createApp({
      render: () => h(TrModelSelector, { models, searchable: true }),
    })
    subAppB.use(createTinyRobotConfig({ locale: zhCN, messages: { modelSelector: { placeholder: '插件自定义' } } }))
    subAppB.mount(appUseHostB.value)
  }

  if (appUseHostC.value) {
    subAppC = createApp({
      render: () => h(TrModelSelector, { models, searchable: true }),
    })
    subAppC.use(createTinyRobotConfig({ i18n: lazySubscribeSourceB }))
    subAppC.mount(appUseHostC.value)
  }
})

onBeforeUnmount(() => {
  subAppA?.unmount()
  subAppB?.unmount()
  subAppC?.unmount()
  partialStore.dispose()
  externalStore.dispose()
  lazySubscribeInnerA.dispose()
  lazySubscribeInnerB.dispose()
})
</script>

<template>
  <div>
    <!-- 1. No ConfigProvider: default zh-CN, zero lang/dir attributes -->
    <div data-testid="i18n-default">
      <TrModelSelector :models="models" searchable />
    </div>

    <!-- 2. Dynamic ConfigProvider with locale & dir toggling -->
    <button type="button" data-testid="toggle-locale" @click="toggleLocale">Toggle Locale: {{ currentLocale }}</button>
    <button type="button" data-testid="toggle-dir" @click="toggleDir">Toggle Dir: {{ currentDir }}</button>
    <TrConfigProvider :locale="currentLocale" :locales="[zhCN, enUS]" :dir="currentDir">
      <div data-testid="i18n-dynamic">
        <TrModelSelector :models="models" searchable />
      </div>

      <!-- Nested messages-only override inherits parent locale -->
      <TrConfigProvider :messages="{ modelSelector: { placeholder: 'Nested Override' } }">
        <div data-testid="i18n-nested-messages">
          <TrModelSelector :models="models" searchable />
        </div>
      </TrConfigProvider>

      <!-- Nested explicit locale locks subtree -->
      <TrConfigProvider locale="zh-CN">
        <div data-testid="i18n-nested-locked">
          <TrModelSelector :models="models" searchable />
        </div>
      </TrConfigProvider>
    </TrConfigProvider>

    <!-- 3. Messages-only top-level provider does not write lang or dir -->
    <TrConfigProvider :messages="{ modelSelector: { placeholder: 'Only Messages' } }">
      <div data-testid="i18n-messages-only">
        <TrModelSelector :models="models" searchable />
      </div>
    </TrConfigProvider>

    <!-- 4. Explicit empty string props preserved -->
    <TrConfigProvider :locale="enUS">
      <div data-testid="i18n-empty-string">
        <TrModelSelector :models="[]" placeholder="" search-placeholder="" empty-text="" searchable />
      </div>
    </TrConfigProvider>

    <!-- 5. External I18nSource unmount does not dispose store -->
    <button type="button" data-testid="toggle-external-mount" @click="mountExternal = !mountExternal">
      Toggle External
    </button>
    <button type="button" data-testid="check-external-alive" @click="switchExternalAndCheck">
      Check External Alive
    </button>
    <output data-testid="external-alive-output">{{ externalAfterUnmount }}</output>
    <TrConfigProvider :i18n="partialStore">
      <PartialLocaleProbe />
      <div data-testid="i18n-partial">
        <TrModelSelector :models="[]" searchable />
      </div>
    </TrConfigProvider>
    <TrConfigProvider v-if="mountExternal" :i18n="externalStore">
      <div data-testid="i18n-external">
        <TrModelSelector :models="models" searchable />
      </div>
    </TrConfigProvider>

    <!-- 6. app.use(TinyRobot, options) and createTinyRobotConfig isolated per Vue app -->
    <div ref="appUseHostA" data-testid="i18n-app-use" />
    <div ref="appUseHostB" data-testid="i18n-create-config" />
    <div ref="appUseHostC" data-testid="i18n-plugin-lazy-subscribe" />

    <!-- 7. Source initializing locale during subscribe() -->
    <TrConfigProvider :i18n="lazySubscribeSourceA">
      <div data-testid="i18n-provider-lazy-subscribe">
        <TrModelSelector :models="models" searchable />
      </div>
    </TrConfigProvider>
  </div>
</template>
