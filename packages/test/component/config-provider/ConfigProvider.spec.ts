import { expect, test } from '@playwright/experimental-ct-vue'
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
})
