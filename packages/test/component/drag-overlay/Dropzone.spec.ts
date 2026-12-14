import { expect, test, type Locator } from '@playwright/experimental-ct-vue'
import DropzoneFixture from './Dropzone.fixture.vue'

async function dispatchDrag(zone: Locator, type: 'dragenter' | 'dragleave' | 'drop', fileName?: string) {
  await zone.evaluate(
    (el, { type, fileName }) => {
      const dataTransfer = new DataTransfer()
      if (fileName) dataTransfer.items.add(new File(['hello'], fileName, { type: 'text/plain' }))
      el.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer }))
    },
    { type, fileName },
  )
}

test('DZ-03: toggling disabled after mount takes effect immediately', async ({ mount }) => {
  const component = await mount(DropzoneFixture)
  const zone = component.getByTestId('dropzone')
  const dragging = component.getByTestId('dragging-state')
  const dropped = component.getByTestId('dropped')

  await dispatchDrag(zone, 'dragenter')
  await expect(dragging).toHaveText('true')

  // Disabling mid-drag ends the drag session.
  await component.getByTestId('toggle-disabled').click()
  await expect(component.getByTestId('disabled-state')).toHaveText('true')
  await expect(dragging).toHaveText('false')

  await dispatchDrag(zone, 'dragenter')
  await expect(dragging).toHaveText('false')
  await dispatchDrag(zone, 'drop', 'blocked.txt')
  await expect(dropped).toHaveText('')

  // Re-enabling restores drag and drop without remounting.
  await component.getByTestId('toggle-disabled').click()
  await dispatchDrag(zone, 'dragenter')
  await expect(dragging).toHaveText('true')
  await dispatchDrag(zone, 'drop', 'ok.txt')
  await expect(dragging).toHaveText('false')
  await expect(dropped).toHaveText('ok.txt')
})

test('DZ-03: a dropzone mounted disabled starts accepting drops once enabled', async ({ mount }) => {
  const component = await mount(DropzoneFixture, { props: { initiallyDisabled: true } })
  const zone = component.getByTestId('dropzone')

  await dispatchDrag(zone, 'dragenter')
  await expect(component.getByTestId('dragging-state')).toHaveText('false')
  await dispatchDrag(zone, 'drop', 'blocked.txt')
  await expect(component.getByTestId('dropped')).toHaveText('')

  await component.getByTestId('toggle-disabled').click()
  await dispatchDrag(zone, 'dragenter')
  await expect(component.getByTestId('dragging-state')).toHaveText('true')
  await dispatchDrag(zone, 'drop', 'ok.txt')
  await expect(component.getByTestId('dropped')).toHaveText('ok.txt')
})
