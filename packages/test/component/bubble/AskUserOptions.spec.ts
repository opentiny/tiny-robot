import { expect, test } from '@playwright/experimental-ct-vue'
import AskUserOptionsFixture from './AskUserOptions.fixture.vue'
import AskUserOptionsHost from './AskUserOptionsHost.fixture.vue'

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

test('independent Vue apps preserve their own selection and accessible group name', async ({ mount }) => {
  const host = await mount(AskUserOptionsHost, { props: { twoApps: true } })
  const groups = host.getByRole('group')
  await groups.first().getByText('null', { exact: true }).click()
  await groups.last().getByText('null', { exact: true }).click()
  await expect(groups.first().getByRole('radio', { name: 'null' })).toBeChecked()
  await expect(groups.last().getByRole('radio', { name: 'null' })).toBeChecked()
  await expect(host.locator('output')).toHaveText(['null', 'null'])
  await expect(groups.first()).toHaveAccessibleName('默认值')
  await expect(groups.last()).toHaveAccessibleName('备用值')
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
