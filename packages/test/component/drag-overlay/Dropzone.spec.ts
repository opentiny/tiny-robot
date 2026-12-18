import { expect, test } from '@playwright/experimental-ct-vue'
import type { ElementHandle, Locator } from '@playwright/test'
import DropzoneFixture from './Dropzone.fixture.vue'

async function dispatchDrag(
  target: Locator | ElementHandle,
  type: 'dragenter' | 'dragleave' | 'dragover' | 'drop',
  files: { name: string; size: number; type: string; content?: string }[] = [],
) {
  const element = 'elementHandle' in target ? await target.elementHandle() : target
  return element.evaluate(
    (el, { type, files }) => {
      const dataTransfer = new DataTransfer()
      for (const file of files) {
        dataTransfer.items.add(new File([file.content ?? 'a'.repeat(file.size)], file.name, { type: file.type }))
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

const okFile = { ...textFile, name: 'ok.txt', size: 4 }
const pngFile = { name: 'bad.png', size: 4, type: 'image/png' }

test('DZ-01 stays active across nested drag events and reports mixed results in order', async ({ mount }) => {
  const component = await mount(DropzoneFixture, { props: { maxSize: 4, multiple: true, verifyFiles: true } })
  const zone = component.getByTestId('zone')
  const child = zone.getByTestId('child')
  const overlay = component.getByTestId('overlay')
  const files = [{ ...okFile, content: 'good' }, pngFile]

  await dispatchDrag(zone, 'dragenter', files)
  await dispatchDrag(child, 'dragenter', files)
  await dispatchDrag(child, 'dragleave', files)
  await expect(overlay).toBeVisible()
  await expectCalls(component, [initialStart])
  expect(await dispatchDrag(zone, 'dragover', files)).toBe(true)
  expect(await dispatchDrag(zone, 'drop', files)).toBe(true)
  await expectCalls(component, [
    initialStart,
    initialEnd,
    [
      'initial',
      'error',
      {
        files: [{ name: pngFile.name, size: pngFile.size, type: pngFile.type, nativeFile: true }],
        code: 'file-type-not-allowed',
        message: '文件类型不匹配 (accept: .txt)',
      },
    ],
    ['initial', 'drop', [{ name: okFile.name, size: okFile.size, type: okFile.type, nativeFile: true, text: 'good' }]],
  ])
  await expect(overlay).toBeHidden()
})

for (const { name, files, code, message, multiple = true } of [
  {
    name: 'four files for a three-file zone',
    files: [okFile, ...['two', 'three', 'four'].map((name) => ({ ...okFile, name: name + '.txt' }))],
    code: 'file-count-exceeded',
    message: '文件数量不能超过 3 个',
  },
  {
    name: 'a TXT over four bytes',
    files: [{ ...okFile, name: 'large.txt', size: 5 }],
    code: 'file-size-exceeded',
    message: '文件大小不能超过 0.000003814697265625MB',
  },
  {
    name: 'two valid files in single-file mode',
    files: [okFile, { ...okFile, name: 'two.txt' }],
    code: 'file-count-exceeded',
    message: '只允许上传一个文件',
    multiple: false,
  },
]) {
  test(`DZ-02 rejects ${name} and accepts nothing`, async ({ mount }) => {
    const component = await mount(DropzoneFixture, { props: { maxSize: 4, multiple } })
    const zone = component.getByTestId('zone')
    const overlay = component.getByTestId('overlay')

    await dispatchDrag(zone, 'dragenter', files)
    await expect(overlay).toBeVisible()
    expect(await dispatchDrag(zone, 'drop', files)).toBe(true)
    await expectCalls(component, [initialStart, initialEnd, ['initial', 'error', { files, code, message }]])
    await expect(overlay).toBeHidden()
  })
}

test('DZ-02 rejects only valid files when a mixed batch exceeds single-file mode', async ({ mount }) => {
  const component = await mount(DropzoneFixture, {
    props: { accept: '.txt', maxSize: 4, maxFiles: 4, multiple: false },
  })
  const zone = component.getByTestId('zone')
  const overlay = component.getByTestId('overlay')
  const secondValidFile = { ...okFile, name: 'second.txt' }
  const oversized = { ...okFile, name: 'large.txt', size: 5 }
  const files = [okFile, secondValidFile, pngFile, oversized]

  await dispatchDrag(zone, 'dragenter', files)
  await expect(overlay).toBeVisible()
  expect(await dispatchDrag(zone, 'drop', files)).toBe(true)
  await expectCalls(component, [
    initialStart,
    initialEnd,
    [
      'initial',
      'error',
      {
        files: [okFile, secondValidFile],
        code: 'file-count-exceeded',
        message: '只允许上传一个文件',
      },
    ],
  ])
  await expect(overlay).toBeHidden()
})

test('DZ-03 stops watching the reactive binding after unbinding during a drag', async ({ mount }) => {
  const component = await mount(DropzoneFixture, { props: { reactiveOptions: true } })
  const zone = component.getByTestId('zone')
  const overlay = component.getByTestId('overlay')
  const toggle = component.getByTestId('toggle-reactive-binding')
  const started = ['direct', 'dragging', true, 'zone']
  const ended = ['direct', 'dragging', false, null]

  await dispatchDrag(zone, 'dragenter', [okFile])
  await expect(overlay).toBeVisible()
  await expectCalls(component, [started])

  await component.update({ props: { bound: false, reactiveOptions: true } })
  await expect(zone).toHaveCount(0)
  await expect(overlay).toBeHidden()
  await expectCalls(component, [started, ended])

  await toggle.click()
  await expectCalls(component, [started, ended])
  await expect(overlay).toBeHidden()
})

const pngMimeFile = { ...pngFile, name: 'png-data.bin' }
const jpegMimeFile = { name: 'jpeg-data.bin', size: 3, type: 'image/jpeg' }
const mimeCases = [
  { accept: 'image/*', accepted: [pngMimeFile, jpegMimeFile], rejected: [textFile] },
  { accept: 'image/png', accepted: [pngMimeFile], rejected: [jpegMimeFile, textFile] },
]

for (const { accept, accepted, rejected } of mimeCases) {
  test('DZ-02 accepts a MIME match at the size limit for ' + accept, async ({ mount }) => {
    const component = await mount(DropzoneFixture, { props: { accept, maxSize: 4, multiple: true } })
    const zone = component.getByTestId('zone')
    const files = [pngMimeFile, jpegMimeFile, textFile]

    await dispatchDrag(zone, 'dragenter', files)
    expect(await dispatchDrag(zone, 'drop', files)).toBe(true)
    await expectCalls(component, [
      initialStart,
      initialEnd,
      [
        'initial',
        'error',
        { files: rejected, code: 'file-type-not-allowed', message: '文件类型不匹配 (accept: ' + accept + ')' },
      ],
      ['initial', 'drop', accepted],
    ])
    await expect(component.getByTestId('overlay')).toBeHidden()
  })
}

test('DZ-02 groups type and size rejections under the size error before accepting valid files', async ({ mount }) => {
  const component = await mount(DropzoneFixture, { props: { maxSize: 4 } })
  const zone = component.getByTestId('zone')
  const oversized = { ...okFile, name: 'large.txt', size: 5 }
  const files = [pngFile, oversized, okFile]

  await dispatchDrag(zone, 'dragenter', files)
  expect(await dispatchDrag(zone, 'drop', files)).toBe(true)
  await expectCalls(component, [
    initialStart,
    initialEnd,
    [
      'initial',
      'error',
      {
        files: [pngFile, oversized],
        code: 'file-size-exceeded',
        message: '文件大小不能超过 0.000003814697265625MB',
      },
    ],
    ['initial', 'drop', [okFile]],
  ])
  await expect(component.getByTestId('overlay')).toBeHidden()
})

test('DZ-03 replaces a reactive binding without remounting and stops watching the previous object', async ({
  mount,
}) => {
  const component = await mount(DropzoneFixture, { props: { reactiveOptions: true } })
  const zone = component.getByTestId('zone')
  const original = await zone.elementHandle()
  const overlay = component.getByTestId('overlay')
  const directStart = ['direct', 'dragging', true, 'zone']
  const replacementEnd = ['replacement', 'dragging', false, null]

  await dispatchDrag(zone, 'dragenter')
  await expectCalls(component, [directStart])
  await component.getByRole('button', { name: 'Replace reactive binding' }).click()
  expect(await zone.evaluate((el, previous) => el === previous, original)).toBe(true)
  await expect(overlay).toBeVisible()

  await component.getByTestId('toggle-reactive-binding').click()
  await expectCalls(component, [directStart])
  await expect(overlay).toBeVisible()
  await component.getByRole('button', { name: 'Toggle replacement binding' }).click()
  await expectCalls(component, [directStart, replacementEnd])
  await expect(overlay).toBeHidden()
  expect(await dispatchDrag(zone, 'drop', [csvFile])).toBe(false)

  await component.getByRole('button', { name: 'Toggle replacement binding' }).click()
  await dispatchDrag(zone, 'dragenter')
  await expect(overlay).toBeVisible()
  expect(await dispatchDrag(zone, 'drop', [csvFile])).toBe(true)
  await expectCalls(component, [
    directStart,
    replacementEnd,
    ['replacement', 'dragging', true, 'zone'],
    replacementEnd,
    ['replacement', 'drop', [csvFile]],
  ])
  await expect(overlay).toBeHidden()
})
