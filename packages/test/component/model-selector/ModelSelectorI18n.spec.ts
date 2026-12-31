import { expect, test } from '@playwright/experimental-ct-vue'
import type { Locator, Page } from '@playwright/test'
import ModelSelectorI18n from './ModelSelectorI18n.fixture.vue'

async function getDropdownWrapper(page: Page, testId: string) {
  const trigger = page.getByTestId(testId).getByRole('button')
  const listboxId = await trigger.getAttribute('aria-controls')
  expect(listboxId).toBeTruthy()
  // Public structure: listbox -> panel -> dropdown surface -> overlay root.
  return page.locator(`[id="${listboxId}"]`).locator('xpath=../../..')
}

function getRoot(host: Locator) {
  return host.getByRole('button').locator('xpath=ancestor::div[1]')
}

test('default no-provider renders zh-CN with zero DOM lang/dir attributes', async ({ mount, page }) => {
  const component = await mount(ModelSelectorI18n)
  const host = component.getByTestId('i18n-default')
  const root = getRoot(host)
  const trigger = host.getByRole('button')

  await expect(trigger).toHaveText('选择模型')
  expect(await root.getAttribute('lang')).toBeNull()
  expect(await root.getAttribute('dir')).toBeNull()

  await trigger.click()
  const wrapper = await getDropdownWrapper(page, 'i18n-default')
  expect(await wrapper.getAttribute('lang')).toBeNull()
  expect(await wrapper.getAttribute('dir')).toBeNull()
  await expect(wrapper.getByRole('combobox')).toHaveAttribute('placeholder', '搜索模型')
  await wrapper.getByRole('combobox').fill('zzz')
  await expect(wrapper.getByRole('status')).toHaveText('暂无可用模型')
})

test('dynamic ConfigProvider switches locale while preserving open state & query, and enforces dir="inherit" omission', async ({
  mount,
  page,
}) => {
  const component = await mount(ModelSelectorI18n)
  const host = component.getByTestId('i18n-dynamic')
  const root = getRoot(host)
  const trigger = host.getByRole('button')

  // Initial zh-CN with dir="inherit" -> lang="zh-CN", NO dir attribute
  await expect(trigger).toHaveText('选择模型')
  await expect(root).toHaveAttribute('lang', 'zh-CN')
  expect(await root.getAttribute('dir')).toBeNull()

  await trigger.click()
  const wrapper = await getDropdownWrapper(page, 'i18n-dynamic')
  await expect(wrapper).toHaveAttribute('lang', 'zh-CN')
  expect(await wrapper.getAttribute('dir')).toBeNull()

  // Type a non-matching query while open so emptyText is visible
  const search = wrapper.getByRole('combobox')
  await search.fill('no-match')
  await expect(wrapper.getByRole('status')).toHaveText('暂无可用模型')

  // Switch locale to en-US while open -> keeps open state and query, updates all texts and lang
  await component.getByTestId('toggle-locale').evaluate((el) => (el as HTMLButtonElement).click())
  await expect(trigger).toHaveAttribute('aria-expanded', 'true')
  await expect(trigger).toHaveText('Select model')
  await expect(root).toHaveAttribute('lang', 'en-US')
  await expect(wrapper).toHaveAttribute('lang', 'en-US')
  await expect(search).toHaveValue('no-match')
  await expect(search).toHaveAttribute('placeholder', 'Search models')
  await expect(wrapper.getByRole('status')).toHaveText('No available models')

  // Toggle dir to rtl -> syncs dir="rtl" to both root and Teleported floating wrapper
  await component.getByTestId('toggle-dir').evaluate((el) => (el as HTMLButtonElement).click())
  await expect(root).toHaveAttribute('dir', 'rtl')
  await expect(wrapper).toHaveAttribute('dir', 'rtl')

  // Toggle dir back to inherit -> removes dir attribute completely
  await component.getByTestId('toggle-dir').evaluate((el) => (el as HTMLButtonElement).click())
  await expect(root).not.toHaveAttribute('dir')
  await expect(wrapper).not.toHaveAttribute('dir')
})

test('supports nested ConfigProvider overrides, messages-only no-lang, explicit empty strings, external I18nSource, and app.use / createTinyRobotConfig', async ({
  mount,
  page,
}) => {
  const component = await mount(ModelSelectorI18n)

  // Switch outer to en-US
  await component.getByTestId('toggle-locale').click()

  // Nested messages-only inherits en-US searchPlaceholder while overriding placeholder
  const nestedMsgTrigger = component.getByTestId('i18n-nested-messages').getByRole('button')
  await expect(nestedMsgTrigger).toHaveText('Nested Override')
  await nestedMsgTrigger.click()
  const nestedMsgWrapper = await getDropdownWrapper(page, 'i18n-nested-messages')
  await expect(nestedMsgWrapper.getByRole('combobox')).toHaveAttribute('placeholder', 'Search models')
  await nestedMsgWrapper.getByRole('combobox').press('Escape')

  // Nested locked zh-CN stays zh-CN inside en-US parent
  await expect(component.getByTestId('i18n-nested-locked').getByRole('button')).toHaveText('选择模型')

  // Top-level messages-only writes neither lang nor dir
  const msgOnlyRoot = getRoot(component.getByTestId('i18n-messages-only'))
  await expect(component.getByTestId('i18n-messages-only').getByRole('button')).toHaveText('Only Messages')
  expect(await msgOnlyRoot.getAttribute('lang')).toBeNull()
  expect(await msgOnlyRoot.getAttribute('dir')).toBeNull()

  // Explicit empty strings are preserved instead of falling back to locale defaults
  const emptyStrTrigger = component.getByTestId('i18n-empty-string').getByRole('button')
  await expect(emptyStrTrigger).toHaveText('')
  await emptyStrTrigger.click()
  const emptyStrWrapper = await getDropdownWrapper(page, 'i18n-empty-string')
  await expect(emptyStrWrapper.getByRole('combobox')).toHaveAttribute('placeholder', '')
  await expect(emptyStrWrapper.getByRole('status')).toHaveText('')
  await emptyStrWrapper.getByRole('combobox').press('Escape')

  await expect(component.getByTestId('i18n-partial-public-locale')).toHaveText('["选择模型","","暂无可用模型"]')
  const partial = component.getByTestId('i18n-partial').getByRole('button', { name: '选择模型' })
  await partial.click()
  const panel = await getDropdownWrapper(page, 'i18n-partial')
  await expect(panel.getByRole('combobox')).toHaveAttribute('placeholder', '')
  await expect(panel.getByRole('status')).toHaveText('暂无可用模型')
  await panel.getByRole('combobox').press('Escape')

  // External I18nSource works and unmounting provider does NOT dispose the store
  await expect(component.getByTestId('i18n-external').getByRole('button')).toHaveText('Select model')
  await component.getByTestId('toggle-external-mount').click()
  await component.getByTestId('check-external-alive').click()
  await expect(component.getByTestId('external-alive-output')).toHaveText('选择模型')

  // app.use(TinyRobot, { locale: enUS }) & createTinyRobotConfig are isolated per Vue app instance
  await expect(component.getByTestId('i18n-app-use').getByRole('button')).toHaveText('Select model')
  await expect(component.getByTestId('i18n-create-config').getByRole('button')).toHaveText('插件自定义')

  // Sources that initialize their locale during subscribe() reflect the post-subscribe snapshot
  await expect(component.getByTestId('i18n-provider-lazy-subscribe').getByRole('button')).toHaveText('Select model')
  await expect(component.getByTestId('i18n-plugin-lazy-subscribe').getByRole('button')).toHaveText('Select model')
})
