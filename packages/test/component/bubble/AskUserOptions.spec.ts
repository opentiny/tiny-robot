import { expect, test } from '@playwright/experimental-ct-vue'
import AskUserOptionsFixture from './AskUserOptions.fixture.vue'
import AskUserOptionsHost from './AskUserOptionsHost.fixture.vue'
import AskUserOptionsControlled from './AskUserOptionsControlled.fixture.vue'

test('action emits one stable value per activation without submitting the enclosing form', async ({ mount }) => {
  const group = await mount(AskUserOptionsFixture)
  await expect(group.getByRole('heading')).toHaveText('是否允许执行此脚本？')
  await expect(group.getByRole('button', { name: '拒绝' })).toHaveText('拒绝')
  const once = group.getByRole('button', { name: /允许本次/ })
  await expect(once).toContainText('仅执行这一次')
  await expect(group.getByRole('button', { name: /始终允许/ })).toBeDisabled()
  await once.click()
  await expect(group.locator('output')).toHaveText('once')
  await group.getByRole('button', { name: /拒绝/ }).press('Enter')
  await expect(group.locator('output')).toHaveText('once,reject')
  await group.update({ props: { disabled: true } })
  await expect(once).toBeDisabled()
})

test('choice modes bind option values as a string or an array', async ({ mount }) => {
  const group = await mount(AskUserOptionsFixture, { props: { mode: 'single' } })
  await group.getByText('允许本次').click()
  await expect(group.locator('output')).toHaveText('"once"')
  await group.update({ props: { mode: 'multiple' } })
  await group.getByText('允许本次').click()
  await group.getByText('拒绝').click()
  await expect(group.locator('output')).toHaveText('["once","reject"]')
  await group.getByText('允许本次').click()
  await expect(group.locator('output')).toHaveText('["reject"]')
})

for (const mode of ['single', 'multiple'] as const) {
  test(`${mode} keeps the accepted selection when the parent declines an update`, async ({ mount }) => {
    const group = await mount(AskUserOptionsControlled, { props: { mode } })
    const role = mode === 'single' ? 'radio' : 'checkbox'
    await group.getByText('React').click()
    await expect(group.locator('output')).toHaveText(mode === 'single' ? '"react"' : '["vue","react"]')
    await expect(group.getByRole(role, { name: 'Vue' })).toBeChecked()
    await expect(group.getByRole(role, { name: 'React' })).not.toBeChecked()
  })
}

test('a parent can clear the selection in response to a radio change', async ({ mount }) => {
  const group = await mount(AskUserOptionsControlled, { props: { mode: 'single', clearOnUpdate: true } })
  await group.getByText('React').click()
  await expect(group.locator('output')).toHaveText('"react"')
  await expect(group.getByRole('radio', { checked: true })).toHaveCount(0)
})

for (const hasCrypto of [true, false]) {
  test(`independent Vue apps preserve selection and group names ${hasCrypto ? 'with' : 'without'} Web Crypto`, async ({
    mount,
    page,
  }) => {
    if (!hasCrypto) {
      await page.evaluate(() => {
        Object.defineProperty(window, 'crypto', { configurable: true, value: undefined })
      })
    }
    const host = await mount(AskUserOptionsHost, { props: { twoApps: true } })
    const groups = host.getByRole('group')
    const radios = host.getByRole('radio', { name: 'null' })
    await expect(radios.first()).toHaveAttribute('name', /.+/)
    await expect(radios.last()).toHaveAttribute('name', /.+/)
    await groups.first().getByText('null', { exact: true }).click()
    await groups.last().getByText('null', { exact: true }).click()
    await expect(radios.first()).toBeChecked()
    await expect(radios.last()).toBeChecked()
    await expect(host.locator('output')).toHaveText(['null', 'null'])
    await expect(groups.first()).toHaveAccessibleName('默认值')
    await expect(groups.last()).toHaveAccessibleName('备用值')
  })
}

test('a slotted radio shares the native group and follows its disabled state', async ({ mount, page }) => {
  await page.evaluate(() => {
    Object.defineProperty(window, 'crypto', { configurable: true, value: {} })
  })
  const host = await mount(AskUserOptionsFixture, { props: { mode: 'single' } })
  const once = host.getByRole('radio', { name: /允许本次/ })
  const other = host.getByRole('radio', { name: '其他' })
  await expect(once).toHaveAttribute('name', /.+/)
  await expect(other).toHaveAttribute('name', (await once.getAttribute('name'))!)
  await host.getByText('允许本次').click()
  await other.check()
  await expect(once).not.toBeChecked()
  await expect(host.locator('output')).toHaveText('"other"')
  await host.update({ props: { mode: 'single', disabled: true } })
  await expect(once).toBeDisabled()
  await expect(other).toBeDisabled()
})

test('a list without a heading can be named by an external title', async ({ mount }) => {
  const host = await mount(AskUserOptionsFixture, { props: { mode: 'single' } })
  await expect(host.getByRole('group', { name: '选择操作' }).getByRole('radio', { name: '拒绝' })).toBeVisible()
})

test('the string "undefined" is selected only after the user chooses it', async ({ mount }) => {
  const host = await mount(AskUserOptionsHost)
  const group = host.getByRole('group')
  const radio = group.getByRole('radio', { name: 'undefined' })
  await expect(radio).not.toBeChecked()
  await group.getByText('undefined').click()
  await expect(radio).toBeChecked()
  await expect(host.locator('output')).toHaveText('undefined')
})

test('global Label and Button components cannot replace native option controls', async ({ mount }) => {
  const host = await mount(AskUserOptionsHost, { props: { globalControls: true } })
  await host.getByText('null', { exact: true }).click()
  await expect.soft(host.getByRole('radio', { name: 'null' })).toBeChecked()
  await host.getByRole('button', { name: '拒绝' }).click()
  await expect(host.locator('form output')).toHaveText('reject')
})
