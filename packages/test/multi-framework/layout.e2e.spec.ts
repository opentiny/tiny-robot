import { openScenario, test } from './helpers/harness'
import {
  expectControlledLayout,
  expectLayoutOverlayHost,
  expectNestedScrollIsolation,
  expectResizeCancellation,
  expectTouchDragWithinViewport,
} from './helpers/layout'

test('LF-01 accepts and rejects controlled sidebar requests without changing the other side', async ({ page }) => {
  await openScenario(page, 'layout')
  await expectControlledLayout(page)
})

test.describe('Floating Layout contract', () => {
  test.use({ viewport: { width: 640, height: 600 }, hasTouch: true })
  test('LF-02 keeps touch dragging within the viewport with matching end payload', async ({ page }) => {
    await openScenario(page, 'layout', { params: { variant: 'floating' } })
    await expectTouchDragWithinViewport(page)
  })
  test('LF-02 ends cancelled resizing once and supports the next gesture', async ({ page }) => {
    await openScenario(page, 'layout', { params: { variant: 'floating' } })
    await expectResizeCancellation(page)
  })
  test('LF-03 isolates inner and document scrolling through minimum resizing', async ({ page }) => {
    await openScenario(page, 'layout', { params: { variant: 'floating' } })
    await expectNestedScrollIsolation(page)
  })
})

test('LF-06 uses the real floating host through mode changes, selection and remount', async ({ page }) => {
  await openScenario(page, 'layout', { params: { variant: 'floating' } })
  await expectLayoutOverlayHost(page)
})

test('LF-06 preserves explicit appendTo precedence through actual Layout mode changes', async ({ page }) => {
  await openScenario(page, 'layout', { params: { variant: 'floating', appendTo: '#layout-explicit-overlay' } })
  await expectLayoutOverlayHost(page, true)
})
