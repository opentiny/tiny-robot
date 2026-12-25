import type { Locator } from '@playwright/test'

// Sample across ResizeObserver delivery and subsequent animation frames, including any temporary jump.
export const maxScrollDisplacement = (list: Locator, initialTop: number) =>
  list.evaluate(async (el, top) => {
    let max = Math.abs(el.scrollTop - top)
    for (let frame = 0; frame < 6; frame++) {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
      max = Math.max(max, Math.abs(el.scrollTop - top))
    }
    return max
  }, initialTop)
