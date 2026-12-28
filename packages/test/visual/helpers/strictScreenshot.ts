import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { expect, type Locator, type Page, type TestInfo } from '@playwright/test'
import pixelmatch from 'pixelmatch'
import { PNG } from 'pngjs'

const style = readFileSync(new URL('../screenshot.css', import.meta.url), 'utf8')

function samePixels(a: PNG, b: PNG) {
  return a.width === b.width && a.height === b.height && a.data.equals(b.data)
}

function pad(image: PNG, width: number, height: number) {
  if (image.width === width && image.height === height) return image.data
  const padded = new PNG({ width, height })
  PNG.bitblt(image, padded, 0, 0, image.width, image.height, 0, 0)
  return padded.data
}

// Playwright's built-in screenshot matcher filters anti-aliased pixels even at threshold zero.
export function compareScreenshots(expected: PNG, actual: PNG) {
  const width = Math.max(expected.width, actual.width)
  const height = Math.max(expected.height, actual.height)
  const resized = expected.width !== actual.width || expected.height !== actual.height
  if (samePixels(expected, actual)) return

  const diff = new PNG({ width, height })
  const count = pixelmatch(pad(expected, width, height), pad(actual, width, height), diff.data, width, height, {
    threshold: 0,
    includeAA: true,
  })
  const size = resized
    ? `Expected ${expected.width}×${expected.height}, received ${actual.width}×${actual.height}. `
    : ''
  if (resized || count) return { message: `${size}${count} differing pixels`, diff: PNG.sync.write(diff) }
}

export async function expectStrictScreenshot(target: Page | Locator, info: TestInfo, component: string, name: string) {
  const path = info.snapshotPath(component, name)
  const mode = info.config.updateSnapshots
  const baseline = existsSync(path) ? readFileSync(path) : undefined
  const expected = baseline && PNG.sync.read(baseline)
  const capture = () => target.screenshot({ animations: 'disabled', caret: 'hide', scale: 'css', style })
  let bytes = await capture()
  let actual = PNG.sync.read(bytes)

  // Fast path for matching screenshots. Otherwise wait for consecutive stable renders.
  if (mode !== 'all' && expected && samePixels(expected, actual)) return

  async function attachComparison(diff?: Buffer) {
    for (const [label, body] of [
      ['expected', baseline],
      ['actual', bytes],
      ['diff', diff],
    ] as const) {
      if (body) await info.attach(`${name.slice(0, -4)}-${label}.png`, { body, contentType: 'image/png' })
    }
  }

  try {
    await expect
      .poll(
        async () => {
          const previous = actual
          const next = await capture()
          actual = PNG.sync.read(next)
          bytes = next
          return samePixels(previous, actual)
        },
        { message: `Unstable screenshot: ${component}/${name}` },
      )
      .toBe(true)
  } catch (error) {
    try {
      await attachComparison(expected && compareScreenshots(expected, actual)?.diff)
    } catch (attachmentError) {
      // Keep the original stabilization failure if the reporter cannot store the images.
      console.warn('Unable to attach screenshot diagnostics', attachmentError)
    }
    throw error
  }

  const difference = expected && compareScreenshots(expected, actual)
  if (mode !== 'all' && expected && !difference) return
  if (mode === 'changed' || mode === 'all') {
    if (process.env.AUTHORITATIVE_PROJECT !== info.project.name || process.env.UPDATE_MODE !== mode) {
      throw new Error('Use visual-update.yml to generate candidate baselines')
    }
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, bytes)
    return
  }

  await attachComparison(difference?.diff)
  throw new Error(`${component}/${name}: ${difference?.message ?? 'Missing baseline'}`)
}
