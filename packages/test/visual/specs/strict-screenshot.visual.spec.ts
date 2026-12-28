import { PNG } from 'pngjs'
import { compareScreenshots } from '../helpers/strictScreenshot'
import { expect, test } from '../helpers/visualHarness'

function image(width = 5, height = 5) {
  const png = new PNG({ width, height })
  png.data.fill(255)
  return png
}

test('strict screenshots detect a single channel step', () => {
  const actual = image()
  expect(compareScreenshots(image(), actual)).toBeUndefined()
  actual.data[0] = 254
  expect(compareScreenshots(image(), actual)?.message).toContain('1 differing pixel')
})

test('strict screenshots include an anti-aliased edge between black and white regions', () => {
  const expected = image()
  const actual = image()
  for (let y = 0; y < 5; y++) {
    for (const png of [expected, actual]) {
      for (let x = 0; x <= 2; x++) {
        const offset = (y * 5 + x) * 4
        png.data.fill(x === 2 ? 128 : 0, offset, offset + 3)
      }
    }
  }
  const center = (2 * actual.width + 2) * 4
  actual.data.fill(255, center, center + 3)
  expect(compareScreenshots(expected, actual)?.message).toContain('1 differing pixel')
})

test('strict screenshots report a size change and attach a padded diff', () => {
  const expected = PNG.sync.read(PNG.sync.write(image()))
  const result = compareScreenshots(expected, image(6, 4))
  expect(result?.message).toContain('Expected 5×5, received 6×4')
  if (!result) throw new Error('Expected size mismatch')
  const { width, height } = PNG.sync.read(result.diff)
  expect({ width, height }).toEqual({ width: 6, height: 5 })
})
