import { expect, type Locator } from '../../component-test'

export const distance = (root: Locator) => root.evaluate((el) => el.scrollHeight - el.clientHeight - el.scrollTop)
export const atBottom = (root: Locator) => expect.poll(() => distance(root)).toBeLessThanOrEqual(1)
export const settle = (root: Locator) =>
  root.evaluate(
    () => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
  )
export const settleRendererRecovery = (root: Locator) =>
  root.evaluate(
    () =>
      new Promise<void>((resolve) => {
        let frames = 0
        const nextFrame = () => {
          if (++frames === 5) {
            resolve()
            return
          }
          requestAnimationFrame(nextFrame)
        }
        requestAnimationFrame(nextFrame)
      }),
  )
export const resize = (probe: Locator, action = 'expand') => probe.getByTestId(action).dispatchEvent('click')
