import { expect, test } from '@playwright/experimental-ct-vue'
import ScrollbarFixture from './LayoutProxyScrollbar.fixture.vue'
import { expectProxyScrollbarLifecycle } from '../../multi-framework/helpers/layout'

test('LF-05 rebinds during a drag and cleans up cancellation, unmount and remount', async ({ mount, page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await mount(ScrollbarFixture)
  await expectProxyScrollbarLifecycle(page)
  expect(errors).toEqual([])
})
