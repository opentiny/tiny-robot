import type { Locator } from '@playwright/test'

export async function nestAnchorContainer(content: Locator, id: string) {
  await content.evaluate((el, id) => {
    const frame = el.parentElement!
    const outer = document.createElement('div')
    outer.dataset.testid = 'outer-pane'
    outer.style.cssText = 'height:420px;overflow:auto'
    frame.before(outer)
    const other = document.createElement('section')
    other.dataset.anchorId = id
    other.style.height = '100px'
    const spacer = document.createElement('div')
    spacer.style.height = '800px'
    outer.append(other, frame, spacer)
    outer.scrollTop = 90
    document.body.style.minHeight = '2000px'
    window.scrollTo(0, 20)
  }, id)
  return () =>
    content
      .page()
      .getByTestId('outer-pane')
      .evaluate((el) => [window.scrollY, el.scrollTop])
}
