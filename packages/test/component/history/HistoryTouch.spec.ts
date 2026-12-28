import { expect, test } from '@playwright/experimental-ct-vue'
import HistoryTouch from './HistoryTouch.fixture.vue'

test.use({ hasTouch: true, viewport: { width: 320, height: 640 } })

const title = '季度项目规划与进度跟踪'.repeat(6)

test('touch rename preserves a clipped title on cancel and confirms only the targeted chat', async ({ mount }) => {
  const host = await mount(HistoryTouch, { props: { title } })
  const label = host.getByTitle(title)
  const trigger = host.getByRole('button', { name: `${title} 更多操作` })
  const editor = host.getByRole('textbox')
  const edit = async () => {
    await expect(trigger).toBeInViewport({ ratio: 1 })
    await trigger.tap()
    await host.getByRole('menuitem', { name: '重命名' }).tap()
    await expect(editor).toHaveValue(title)
  }
  await expect(label).toHaveText(title)
  expect(await label.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true)
  await expect(label).toHaveCSS('overflow-x', 'hidden')
  await expect(label).toHaveCSS('text-overflow', 'ellipsis')
  await edit()
  await editor.fill('Discard')
  await host.getByRole('button', { name: '取消重命名' }).tap()
  await expect(editor).toBeHidden()
  await expect(host.getByRole('status')).toBeEmpty()
  await edit()
  await editor.fill('项目计划')
  await host.getByRole('button', { name: '确认重命名' }).tap()
  await expect(editor).toBeHidden()
  await expect(host.getByRole('status')).toHaveText('target:项目计划')
})
