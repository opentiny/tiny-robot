import { expect, test } from '@playwright/experimental-ct-vue'
import type { ElementHandle, Locator } from '@playwright/test'
import DropzoneFixture from './Dropzone.fixture.vue'

async function dispatchDrag(
  target: Locator | ElementHandle,
  type: 'dragenter' | 'dragleave' | 'dragover' | 'drop',
  files: { name: string; size: number; type: string }[] = [],
) {
  const element = 'elementHandle' in target ? await target.elementHandle() : target
  return element.evaluate(
    (el, { type, files }) => {
      const dataTransfer = new DataTransfer()
      for (const file of files) {
        dataTransfer.items.add(new File(['a'.repeat(file.size)], file.name, { type: file.type }))
      }
      const event = new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer })
      el.dispatchEvent(event)
      return event.defaultPrevented
    },
    { type, files },
  )
}

const textFile = { name: 'file.txt', size: 2, type: 'text/plain' }
const csvFile = { name: 'file.csv', size: 2, type: 'text/csv' }
const initialStart = ['initial', 'dragging', true, 'zone']
const initialEnd = ['initial', 'dragging', false, null]
const updatedStart = ['updated', 'dragging', true, 'zone']
const updatedEnd = ['updated', 'dragging', false, null]

function expectCalls(component: Locator, calls: unknown[][]) {
  return expect(component.getByTestId('calls')).toHaveText(JSON.stringify(calls))
}

test('stops showing and accepting drags when an enabled dropzone is disabled', async ({ mount }) => {
  const component = await mount(DropzoneFixture)
  const zone = component.getByTestId('zone')
  const overlay = component.getByTestId('overlay')

  await dispatchDrag(zone, 'dragenter')
  await expect(overlay).toBeVisible()
  await component.update({ props: { disabled: true } })
  await expect(overlay).toBeHidden()

  await dispatchDrag(zone, 'dragenter')
  expect(await dispatchDrag(zone, 'dragover')).toBe(false)
  expect(await dispatchDrag(zone, 'drop', [textFile])).toBe(false)
  await expect(overlay).toBeHidden()
  await expectCalls(component, [initialStart, initialEnd])
})

test('ends a nested drag exactly once through the latest callback when disabled', async ({ mount }) => {
  const component = await mount(DropzoneFixture)
  const zone = component.getByTestId('zone')
  const child = zone.getByTestId('child')
  const overlay = component.getByTestId('overlay')

  await dispatchDrag(zone, 'dragenter')
  await dispatchDrag(child, 'dragenter')
  await expect(overlay).toBeVisible()
  await expectCalls(component, [initialStart])

  await component.update({ props: { disabled: true, revised: true } })
  await expectCalls(component, [initialStart, updatedEnd])
  await expect(overlay).toBeHidden()
  await dispatchDrag(child, 'dragleave')
  await dispatchDrag(zone, 'dragleave')
  expect(await dispatchDrag(zone, 'drop', [csvFile])).toBe(false)
  await expectCalls(component, [initialStart, updatedEnd])
})

test('re-enables the same target with fresh drag state and callbacks', async ({ mount }) => {
  const component = await mount(DropzoneFixture)
  const zone = component.getByTestId('zone')
  const original = await zone.elementHandle()
  const child = zone.getByTestId('child')
  const overlay = component.getByTestId('overlay')

  await dispatchDrag(zone, 'dragenter')
  await dispatchDrag(child, 'dragenter')
  await component.update({ props: { disabled: true, revised: true } })
  await component.update({ props: { disabled: false, revised: true } })
  expect(await zone.evaluate((el, previous) => el === previous, original)).toBe(true)

  await dispatchDrag(child, 'dragleave')
  await dispatchDrag(zone, 'dragleave')
  await expectCalls(component, [initialStart, updatedEnd])
  await dispatchDrag(zone, 'dragenter')
  await expect(overlay).toBeVisible()
  expect(await dispatchDrag(zone, 'dragover')).toBe(true)
  expect(await dispatchDrag(zone, 'drop', [csvFile])).toBe(true)
  await expect(overlay).toBeHidden()
  await expectCalls(component, [initialStart, updatedEnd, updatedStart, updatedEnd, ['updated', 'drop', [csvFile]]])
})

test('accepts drags after enabling an initially disabled dropzone', async ({ mount }) => {
  const component = await mount(DropzoneFixture, { props: { disabled: true } })
  const zone = component.getByTestId('zone')
  const overlay = component.getByTestId('overlay')

  await dispatchDrag(zone, 'dragenter')
  expect(await dispatchDrag(zone, 'dragover')).toBe(false)
  expect(await dispatchDrag(zone, 'drop', [textFile])).toBe(false)
  await expect(overlay).toBeHidden()
  await expectCalls(component, [])

  await component.update({ props: { disabled: false } })
  await dispatchDrag(zone, 'dragenter')
  await expect(overlay).toBeVisible()
  expect(await dispatchDrag(zone, 'drop', [textFile])).toBe(true)
  await expect(overlay).toBeHidden()
  await expectCalls(component, [initialStart, initialEnd, ['initial', 'drop', [textFile]]])
})

test('validates each drop with the latest accept, size, count and callbacks', async ({ mount }) => {
  const component = await mount(DropzoneFixture)
  const zone = component.getByTestId('zone')
  const oversized = { ...csvFile, name: 'large.csv', size: 3 }
  const batch = [csvFile, { ...csvFile, name: 'second.csv' }, { ...csvFile, name: 'third.csv' }]

  await component.update({ props: { revised: true } })
  await dispatchDrag(zone, 'drop', [textFile])
  await dispatchDrag(zone, 'drop', [oversized, csvFile])
  await dispatchDrag(zone, 'drop', batch)

  await expectCalls(component, [
    updatedEnd,
    [
      'updated',
      'error',
      { files: [textFile], code: 'file-type-not-allowed', message: '文件类型不匹配 (accept: .csv)' },
    ],
    updatedEnd,
    [
      'updated',
      'error',
      { files: [oversized], code: 'file-size-exceeded', message: `文件大小不能超过 ${2 / 1024 / 1024}MB` },
    ],
    ['updated', 'drop', [csvFile]],
    updatedEnd,
    ['updated', 'error', { files: batch, code: 'file-count-exceeded', message: '文件数量不能超过 2 个' }],
  ])
})

test('clears the overlay and listeners when the target is unbound', async ({ mount, page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  const component = await mount(DropzoneFixture)
  const zone = component.getByTestId('zone')
  const original = await zone.elementHandle()
  const overlay = component.getByTestId('overlay')

  await dispatchDrag(zone, 'dragenter')
  await expect(overlay).toBeVisible()
  await component.update({ props: { bound: false } })
  await expect(zone).toHaveCount(0)
  await expect(overlay).toBeHidden()
  await expectCalls(component, [initialStart, initialEnd])

  await dispatchDrag(original, 'dragenter')
  await dispatchDrag(original, 'dragleave')
  expect(await dispatchDrag(original, 'dragover')).toBe(false)
  expect(await dispatchDrag(original, 'drop', [textFile])).toBe(false)
  await expectCalls(component, [initialStart, initialEnd])
  await expect(overlay).toBeHidden()
  expect(errors).toEqual([])
})

test('ends a drag only after nested enters and leaves balance', async ({ mount }) => {
  const component = await mount(DropzoneFixture)
  const zone = component.getByTestId('zone')
  const child = zone.getByTestId('child')
  const overlay = component.getByTestId('overlay')

  await dispatchDrag(zone, 'dragenter')
  await dispatchDrag(child, 'dragenter')
  await dispatchDrag(child, 'dragleave')
  await expect(overlay).toBeVisible()
  await expectCalls(component, [initialStart])
  await dispatchDrag(zone, 'dragleave')
  await expect(overlay).toBeHidden()
  await expectCalls(component, [initialStart, initialEnd])
  await dispatchDrag(zone, 'dragenter')
  await expect(overlay).toBeVisible()
  await dispatchDrag(zone, 'dragleave')
  await expect(overlay).toBeHidden()
  await expectCalls(component, [initialStart, initialEnd, initialStart, initialEnd])
})

test('reacts when disabled changes in place on a reactive binding object', async ({ mount }) => {
  const component = await mount(DropzoneFixture, { props: { reactiveOptions: true } })
  const zone = component.getByTestId('zone')
  const overlay = component.getByTestId('overlay')

  await dispatchDrag(zone, 'dragenter')
  await expect(overlay).toBeVisible()
  await component.getByTestId('toggle-reactive-binding').click()
  await expect(overlay).toBeHidden()
  expect(await dispatchDrag(zone, 'drop', [textFile])).toBe(false)
  await expectCalls(component, [
    ['direct', 'dragging', true, 'zone'],
    ['direct', 'dragging', false, null],
  ])

  await component.getByTestId('toggle-reactive-binding').click()
  expect(await dispatchDrag(zone, 'drop', [textFile])).toBe(true)
  await expectCalls(component, [
    ['direct', 'dragging', true, 'zone'],
    ['direct', 'dragging', false, null],
    ['direct', 'dragging', false, null],
    ['direct', 'drop', [textFile]],
  ])
})
