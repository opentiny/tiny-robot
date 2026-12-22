import { expect, test } from '@playwright/experimental-ct-vue'
import SkillActivityDemo from '../../../../docs/demos/bubble/skill-activity.vue'

test('can play a file read failure and then replay the successful Skill workflow', async ({ mount }) => {
  const demo = await mount(SkillActivityDemo)
  const scenarios = demo.getByRole('combobox', { name: '场景' })

  await scenarios.selectOption({ label: '读取失败' })
  await demo.getByRole('button', { name: '播放', exact: true }).click()
  await expect(demo.getByRole('button', { name: '播放中…' })).toBeDisabled()
  const failed = demo.getByRole('button', { name: /^Skill .*读取文件失败/ })
  await failed.click()
  await expect(demo.getByRole('listitem')).toContainText('文件未找到')

  await scenarios.selectOption({ label: '连续调用' })
  await demo.getByRole('button', { name: '播放', exact: true }).click()
  await expect(demo.getByRole('button', { name: /^Skill .*已读取 1 个文件/ })).toBeVisible({ timeout: 15000 })
})
