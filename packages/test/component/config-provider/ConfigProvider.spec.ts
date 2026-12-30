import { createI18nStore, type I18nSource } from '@opentiny/tiny-robot-core/i18n'
import { expect, test } from '@playwright/experimental-ct-vue'
import { createSSRApp, defineComponent, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import ConfigProviderFixture from './ConfigProvider.fixture.vue'

test('default no-provider resolves zh-CN with zero DOM lang/dir attributes', async ({ mount }) => {
  const component = await mount(ConfigProviderFixture)
  const probe = component.getByTestId('i18n-default').locator('.locale-probe')

  await expect(probe.locator('.probe-locale')).toHaveText('zh-CN')
  expect(await probe.getAttribute('lang')).toBeNull()
  expect(await probe.getAttribute('dir')).toBeNull()
})

test('dynamic ConfigProvider switches locale/dir and enforces dir="inherit" omission', async ({ mount }) => {
  const component = await mount(ConfigProviderFixture)
  const probe = component.getByTestId('i18n-dynamic').locator('.locale-probe')

  await expect(probe.locator('.probe-placeholder')).toHaveText('选择模型')
  await expect(probe).toHaveAttribute('lang', 'zh-CN')
  expect(await probe.getAttribute('dir')).toBeNull()

  await component.getByTestId('toggle-locale').click()
  await expect(probe.locator('.probe-placeholder')).toHaveText('Select model')
  await expect(probe.locator('.probe-search')).toHaveText('Search models')
  await expect(probe).toHaveAttribute('lang', 'en-US')
  expect(await probe.getAttribute('dir')).toBeNull()

  await component.getByTestId('toggle-dir').click()
  await expect(probe).toHaveAttribute('dir', 'rtl')

  await component.getByTestId('toggle-dir').click()
  await expect(probe).not.toHaveAttribute('dir')
})

test('supports nested ConfigProvider overrides, messages-only no-lang, external I18nSource, and app.use / createTinyRobotConfig', async ({
  mount,
}) => {
  const component = await mount(ConfigProviderFixture)

  await component.getByTestId('toggle-locale').click()

  // Nested messages-only inherits en-US searchPlaceholder while overriding placeholder
  const nestedMsg = component.getByTestId('i18n-nested-messages').locator('.locale-probe')
  await expect(nestedMsg.locator('.probe-placeholder')).toHaveText('Nested Override')
  await expect(nestedMsg.locator('.probe-search')).toHaveText('Search models')

  // Nested locked zh-CN stays zh-CN inside en-US parent
  await expect(component.getByTestId('i18n-nested-locked').locator('.probe-placeholder')).toHaveText('选择模型')

  // Top-level messages-only writes neither lang nor dir
  const msgOnly = component.getByTestId('i18n-messages-only').locator('.locale-probe')
  await expect(msgOnly.locator('.probe-placeholder')).toHaveText('Only Messages')
  expect(await msgOnly.getAttribute('lang')).toBeNull()
  expect(await msgOnly.getAttribute('dir')).toBeNull()

  // External I18nSource works and unmounting provider does NOT dispose the store
  await expect(component.getByTestId('i18n-external').locator('.probe-placeholder')).toHaveText('Select model')
  await component.getByTestId('toggle-external-mount').click()
  await component.getByTestId('check-external-alive').click()
  await expect(component.getByTestId('external-alive-output')).toHaveText('选择模型')

  // app.use(TinyRobot, options) & createTinyRobotConfig are isolated per Vue app instance
  await expect(component.getByTestId('i18n-app-use').locator('.probe-placeholder')).toHaveText('Select model')
  await expect(component.getByTestId('i18n-create-config').locator('.probe-placeholder')).toHaveText('插件自定义')

  // Sources that initialize their locale during subscribe() reflect the post-subscribe snapshot
  await expect(component.getByTestId('i18n-provider-lazy-subscribe').locator('.probe-placeholder')).toHaveText(
    'Select model',
  )
  await expect(component.getByTestId('i18n-plugin-lazy-subscribe').locator('.probe-placeholder')).toHaveText(
    'Select model',
  )

  // Plugin unmount still runs root onUnmounted & clears DOM if unsubscribe throws, and failed mount cleans up & allows retry
  await expect(component.getByTestId('i18n-plugin-lifecycle')).toHaveText(
    JSON.stringify({
      rootUnmounted: true,
      unmountThrew: true,
      throwingUnsubCalls: 1,
      containerCleared: true,
      normalUnsubCalls: 1,
      mountThrew: true,
      failedMountListeners: 0,
      firstRetryThrew: true,
      retryListenersAfterFail: 0,
      retryUpdatedText: 'Choisir un modèle',
      retryListenersAfterUnmount: 0,
    }),
  )
})

test('does not leak external I18nSource listeners across repeated SSR renderToString in component and plugin modes', async () => {
  const { TrConfigProvider, createTinyRobotConfig, useLocale } = (await import(
    '@opentiny/tiny-robot/dist/config-provider/index.js' as string
  )) as typeof import('@opentiny/tiny-robot')

  let activeListeners = 0
  const inner = createI18nStore({
    locale: 'en-US',
    messages: { sample: { label: 'SSR OK' } },
  })
  const trackedSource: I18nSource = {
    getSnapshot: () => inner.getSnapshot(),
    subscribe(listener) {
      activeListeners += 1
      const unsubscribe = inner.subscribe(listener)
      return () => {
        activeListeners -= 1
        unsubscribe()
      }
    },
  }

  const SsrProbe = defineComponent({
    name: 'SsrProbe',
    setup() {
      const locale = useLocale()
      return () => h('span', { lang: locale.domLang.value, dir: locale.domDir.value }, locale.t('sample.label'))
    },
  })

  try {
    for (let i = 0; i < 3; i += 1) {
      const componentApp = createSSRApp({
        render: () => h(TrConfigProvider, { i18n: trackedSource }, { default: () => h(SsrProbe) }),
      })
      const componentHtml = await renderToString(componentApp)
      expect(componentHtml).toContain('lang="en-US"')
      expect(componentHtml).toContain('SSR OK')
      expect(componentHtml).not.toContain('dir=')

      const pluginApp = createSSRApp({
        render: () => h(SsrProbe),
      })
      pluginApp.use(createTinyRobotConfig({ i18n: trackedSource }))
      const pluginHtml = await renderToString(pluginApp)
      expect(pluginHtml).toContain('lang="en-US"')
      expect(pluginHtml).toContain('SSR OK')
      expect(pluginHtml).not.toContain('dir=')
    }

    expect(activeListeners).toBe(0)
  } finally {
    inner.dispose()
  }
})
