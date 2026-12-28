import { expect, test } from '@playwright/experimental-ct-vue'
import AskUserOptionsFixture from './AskUserOptions.fixture.vue'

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
