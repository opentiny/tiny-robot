import { openScenario, test } from './helpers/harness'
import { expectProxyScrollbarLifecycle } from './helpers/layout'

test('LF-05 replaces the scroll host mid-drag and restores native interaction after teardown', async ({ page }) => {
  await openScenario(page, 'layout-proxy-scrollbar')
  await expectProxyScrollbarLifecycle(page)
})
