import { openScenario, test } from './helpers/harness'
import { expectAsideToggleKeyboard } from './helpers/layout'

test('LF-04 synchronizes named keyboard controls, context and native disabled behavior', async ({ page }) => {
  await openScenario(page, 'layout-aside-toggle')
  await expectAsideToggleKeyboard(page)
})
