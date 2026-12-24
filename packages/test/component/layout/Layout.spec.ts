import { expect, test } from '@playwright/experimental-ct-vue'
import LayoutFixture from './Layout.fixture.vue'
import {
  expectControlledLayout,
  expectNestedScrollIsolation,
  expectResizeCancellation,
  expectTouchDragWithinViewport,
} from '../../multi-framework/helpers/layout'

test('LF-01 preserves controlled requests, payloads, event order and independent sidebars', async ({ mount, page }) => {
  await mount(LayoutFixture)
  await expectControlledLayout(page)
})

test.describe('Floating Layout baseline', () => {
  test.use({ viewport: { width: 640, height: 600 }, hasTouch: true })

  test('LF-02 constrains a real touch drag and preserves its final event payload', async ({ mount, page }) => {
    await mount(LayoutFixture, { props: { floating: true } })
    await expectTouchDragWithinViewport(page)
  })

  test('LF-02 cancels resize once at the last valid size and permits another gesture', async ({ mount, page }) => {
    await mount(LayoutFixture, { props: { floating: true } })
    await expectResizeCancellation(page)
  })

  test('LF-03 isolates nested scrolling and retains reading position through minimum resize', async ({
    mount,
    page,
  }) => {
    await mount(LayoutFixture, { props: { floating: true } })
    await expectNestedScrollIsolation(page)
    await expect(page.getByTestId('layout-inner-scroll')).toBeVisible()
  })
})
