import { expect, test } from '@playwright/experimental-ct-vue'
import BubbleLoadingOverrides from './BubbleLoadingOverrides.fixture.vue'
import BubbleMultiPart from './BubbleMultiPart.fixture.vue'
import BubbleFixture from './Bubble.fixture.vue'

test.describe('Bubble', () => {
  test('renders presentation props and default text content', async ({ mount }) => {
    const component = await mount(BubbleFixture)
    const bubble = component.getByTestId('presentation-bubble')
    const box = bubble.locator('[data-box-type="box"]')

    await expect(bubble).toContainText('Hello bubble')
    await expect(bubble).toHaveAttribute('data-role', 'user')
    await expect(bubble).toHaveAttribute('data-placement', 'end')
    await expect(box).toHaveAttribute('data-placement', 'end')
    await expect(box).toHaveAttribute('data-shape', 'rounded')
    await expect(bubble.getByTestId('bubble-avatar')).toHaveText('U')
  })

  test('forwards messages and role to every named slot', async ({ mount }) => {
    const component = await mount(BubbleFixture)
    const bubble = component.getByTestId('presentation-bubble')

    await expect(bubble.getByTestId('bubble-prefix')).toHaveText('user:1')
    await expect(bubble.getByTestId('bubble-suffix')).toHaveText('user:1')
    await expect(bubble.getByTestId('bubble-after')).toHaveText('user:1')
    await expect(bubble.getByTestId('bubble-footer')).toHaveText('user:1:undefined')
  })

  test('renders an empty message without text and hides hidden messages', async ({ mount }) => {
    const component = await mount(BubbleFixture)

    await expect(component.getByTestId('empty-bubble').locator('[data-type="text"]')).toHaveCount(0)
    await expect(component.getByTestId('empty-array-bubble').locator('[data-type="text"]')).toHaveCount(0)
    await expect(component.getByTestId('empty-split-array-bubble').locator('[data-type="text"]')).toHaveCount(0)
    await expect(component.getByTestId('hidden-bubble')).toBeHidden()
  })

  test('renders and updates reasoning before the answer content starts', async ({ mount }) => {
    const component = await mount(BubbleFixture)
    const bubble = component.getByTestId('reasoning-bubble')

    await expect(bubble.locator('[data-type="reasoning"]')).toContainText('正在思考')
    await expect(bubble.locator('[data-type=reasoning]').getByText(/第一段思考/)).toHaveText('第一段思考')

    await component.getByTestId('append-reasoning').click()
    await expect(bubble.locator('[data-type=reasoning]').getByText(/第一段思考/)).toHaveText('第一段思考\n第二段思考')

    await component.getByTestId('finish-reasoning').click()
    await expect(bubble.locator('[data-type="reasoning"]')).toContainText('已思考')
    await expect(bubble.locator('[data-type="text"]')).toHaveText('最终回答')
    await expect(bubble.locator('[data-type=reasoning]').getByText(/第一段思考/)).toHaveText('第一段思考\n第二段思考')
  })

  test('leaves completed reasoning lines untouched while new content is appended', async ({ mount, page }) => {
    const component = await mount(BubbleFixture)
    const bubble = component.getByTestId('reasoning-bubble')
    const detail = bubble.locator('.detail-content')

    await component.getByTestId('append-reasoning').click()
    await expect(detail).toHaveText('第一段思考\n第二段思考')
    await detail.evaluate((element) => {
      const mutated: string[] = []
      new MutationObserver((records) => {
        for (const { target, addedNodes } of records) {
          mutated.push(
            ...(target === element ? Array.from(addedNodes) : [target]).map((node) => node.textContent ?? ''),
          )
        }
      }).observe(element, { childList: true, characterData: true, subtree: true })
      Object.assign(window, { mutatedReasoning: mutated })
    })

    await component.getByTestId('append-reasoning').click()
    await expect(detail).toHaveText('第一段思考\n第二段思考\n第二段思考')

    const mutated = await page.evaluate(() => (window as unknown as { mutatedReasoning: string[] }).mutatedReasoning)
    expect(mutated.length).toBeGreaterThan(0)
    expect(mutated.join('')).not.toContain('第一段思考')
    expect(await detail.evaluate((element) => element.textContent)).toBe('第一段思考\n第二段思考\n第二段思考')
  })

  test('keeps fenced and indented Markdown code blocks keyboard-scrollable within a narrow bubble', async ({
    mount,
    page,
  }) => {
    const component = await mount(BubbleFixture)
    const markdownBubble = component.getByTestId('markdown-overflow-bubble')
    const codeBlocks = markdownBubble.locator('pre')

    await expect(codeBlocks).toHaveCount(2)
    await expect(markdownBubble.locator('h2, li')).toHaveCount(2)
    for (const element of await markdownBubble.locator('h2, li').all()) {
      await expect(element).toHaveCSS('overflow-wrap', 'anywhere')
    }
    await component.getByTestId('before-markdown-code').focus()

    for (const code of await codeBlocks.all()) {
      await expect(code).toHaveCSS('overflow-x', 'auto')
      await expect(code).toHaveAttribute('tabindex', '0')
      await expect(code).toHaveAttribute('role', 'region')
      await expect(code).toHaveAttribute('aria-label', 'Code block')
      expect(await code.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true)

      await page.keyboard.press('Tab')
      await expect(code).toBeFocused()
      await page.keyboard.press('ArrowRight')
      await expect.poll(() => code.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0)
    }

    await page.keyboard.press('Tab')
    await expect(component.getByTestId('append-reasoning')).toBeFocused()
  })

  test('renders loading and tool calls when answer content is empty', async ({ mount }) => {
    const component = await mount(BubbleFixture)

    await expect(component.getByTestId('loading-only-bubble').locator('[data-type="loading"]')).toHaveCount(1)
    await expect(component.getByTestId('tools-only-bubble').locator('[data-type="tool-call"]')).toContainText(
      '正在调用 search',
    )
  })

  test('runs message-based content renderers for empty string and empty array content', async ({ mount }) => {
    const component = await mount(BubbleFixture)

    await expect(component.getByTestId('message-only-bubble').getByTestId('message-only-renderer')).toHaveCount(1)
    await expect(
      component.getByTestId('empty-array-message-only-bubble').getByTestId('message-only-renderer'),
    ).toHaveCount(1)
  })

  test('does not render message errors without an explicitly configured renderer', async ({ mount }) => {
    const component = await mount(BubbleFixture)

    await expect(component.getByTestId('unconfigured-error-bubble').getByRole('alert')).toHaveCount(0)
    await expect(component.getByTestId('unconfigured-provider-error-bubble').getByRole('alert')).toHaveCount(0)
  })

  test('renders one message error immediately after its normal content', async ({ mount }) => {
    const component = await mount(BubbleFixture)
    const bubble = component.getByTestId('content-error-bubble')
    const flow = bubble.locator('[data-type="text"], [role="alert"]')

    await expect(flow).toHaveText(['Partial answer', 'Provider failed'])
    await expect(bubble.getByRole('alert')).toHaveCount(1)
  })

  test('renders error-only and non-nullish error values without empty text nodes', async ({ mount }) => {
    const component = await mount(BubbleFixture)

    await expect(component.getByTestId('error-only-bubble').getByRole('alert')).toHaveText('Only failure')
    await expect(component.getByTestId('error-only-bubble').locator('[data-type="text"]')).toHaveCount(0)
    await expect(component.getByTestId('false-error-bubble').getByRole('alert')).toHaveText('false')
    await expect(component.getByTestId('zero-error-bubble').getByRole('alert')).toHaveText('0')
    await expect(component.getByTestId('empty-error-bubble').getByRole('alert')).toHaveText('')
    await expect(component.getByTestId('null-error-bubble').getByRole('alert')).toHaveCount(0)
    await expect(component.getByTestId('undefined-error-bubble').getByRole('alert')).toHaveCount(0)
  })

  test('uses image box styling only when single-mode content contains images exclusively', async ({ mount }) => {
    const component = await mount(BubbleFixture)

    await expect(component.getByTestId('image-only-bubble').locator('[data-box-type="image"]')).toHaveCount(1)
    await expect(component.getByTestId('mixed-image-first-bubble').locator('[data-box-type="box"]')).toHaveCount(1)
    await expect(
      component.getByTestId('resolved-mixed-image-first-bubble').locator('[data-box-type="box"]'),
    ).toHaveCount(1)
    await expect(component.getByTestId('resolved-image-only-bubble').locator('[data-box-type="image"]')).toHaveCount(1)
  })

  test('applies image box styling per item in split mode', async ({ mount }) => {
    const component = await mount(BubbleFixture)
    const boxes = component
      .getByTestId('split-image-and-text-bubble')
      .locator('[data-box-type="image"], [data-box-type="box"]')

    await expect(boxes).toHaveCount(2)
    await expect(boxes.nth(0)).toHaveAttribute('data-box-type', 'image')
    await expect(boxes.nth(1)).toHaveAttribute('data-box-type', 'box')
  })

  test('splits array content into boxes and exposes each footer index', async ({ mount }) => {
    const component = await mount(BubbleFixture)
    const bubble = component.getByTestId('split-bubble')

    await expect(bubble.locator('[data-box-type="box"]')).toHaveCount(2)
    await expect(bubble.locator('[data-type="text"]')).toHaveText(['First segment', 'Second segment'])
    await expect(bubble.getByTestId('split-footer')).toHaveText(['footer-0', 'footer-1'])
    await expect(bubble.locator('[data-box-type="box"], [role="alert"]')).toHaveText([
      'First segmentfooter-0',
      'Second segmentfooter-1',
      'Split failed',
    ])
    await expect(bubble.getByRole('alert')).toHaveCount(1)
  })

  test('renders content returned by contentResolver', async ({ mount }) => {
    const component = await mount(BubbleFixture)

    await expect(component.getByTestId('resolved-bubble')).toContainText('Resolved content')
    await expect(component.getByTestId('resolved-bubble')).not.toContainText('Original content')
  })

  test('prefers a Bubble-level fallback content renderer', async ({ mount }) => {
    const component = await mount(BubbleFixture)

    await expect(component.getByTestId('fallback-bubble').getByTestId('fallback-content-renderer')).toHaveText(
      'Fallback content 0',
    )
  })
})

test('copies plain text with repeated line breaks collapsed only within the selected bubble', async ({ mount }) => {
  const host = await mount(BubbleFixture)
  const selected = host.getByTestId('copy-bubble')
  const result = await selected.evaluate((bubble) => {
    const selection = window.getSelection()!
    const copy = () => {
      const data = new DataTransfer()
      bubble.dispatchEvent(new ClipboardEvent('copy', { bubbles: true, cancelable: true, clipboardData: data }))
      return data.getData('text/plain')
    }
    selection.selectAllChildren(bubble.querySelector('[data-type=text]')!)
    const inside = copy()
    selection.selectAllChildren(document.querySelector('[data-testid=bubble-prefix]')!)
    const outside = copy()
    selection.removeAllRanges()
    return { inside, outside }
  })
  expect(result).toEqual({ inside: 'One\nTwo', outside: '' })
})

test('releases copy handling when a host reuses an unmounted bubble element', async ({ mount }) => {
  const host = await mount(BubbleFixture)
  const oldBubble = await host.getByTestId('copy-bubble').elementHandle()
  await host.unmount()
  const handled = await oldBubble.evaluate((el) => {
    document.body.append(el)
    const selection = window.getSelection()!
    try {
      el.textContent = 'Archived message'
      selection.selectAllChildren(el)
      const event = new ClipboardEvent('copy', { cancelable: true, bubbles: true, clipboardData: new DataTransfer() })
      el.dispatchEvent(event)
      return event.defaultPrevented
    } finally {
      selection.removeAllRanges()
      el.remove()
    }
  })
  expect(handled).toBe(false)
})

for (const contentRenderMode of ['single', 'split'] as const) {
  test(`updates multipart loading and footer indexes as parts change in ${contentRenderMode} mode`, async ({
    mount,
  }) => {
    const props = { contentRenderMode, loading: true }
    const bubble = await mount(BubbleLoadingOverrides, { props: { ...props, parts: [] } })
    const loading = bubble.locator('[data-type="loading"]')
    const boxes = bubble.locator('[data-box-type="box"]')
    await expect(loading).toBeVisible()
    const parts = [
      { type: 'text', text: 'A' },
      { type: 'text', text: 'B' },
      { type: 'text', text: 'C' },
      { type: 'field' },
    ]
    await bubble.update({ props: { ...props, parts } })
    await expect(loading).toBeVisible()
    await expect(boxes).toHaveCount(contentRenderMode === 'split' ? 4 : 1)
    await expect(boxes.filter({ visible: true })).toHaveCount(contentRenderMode === 'split' ? 2 : 1)
    const remaining = parts.slice(1)
    await bubble.update({ props: { ...props, parts: remaining } })
    await expect(loading).toBeVisible()
    await expect(boxes).toHaveCount(contentRenderMode === 'split' ? 3 : 1)
    await expect(boxes.filter({ visible: true })).toHaveCount(contentRenderMode === 'split' ? 2 : 1)
    const field = bubble.getByRole('textbox', { name: 'Field 2' })
    await field.fill('Oslo')
    const finalParts = [...remaining, { type: 'text', text: 'D' }]
    await bubble.update({ props: { ...props, parts: finalParts } })
    await expect(loading).toBeVisible()
    await expect(field).toHaveValue('Oslo')
    await expect(boxes.filter({ visible: true })).toHaveCount(contentRenderMode === 'split' ? 2 : 1)
    await bubble.update({ props: { ...props, parts: finalParts, loading: false } })
    await expect(loading).toHaveCount(0)
    await expect(bubble.locator('[data-type="text"]')).toHaveText(['B', 'C', 'D'])
    await expect(bubble.getByTestId('part-footer')).toHaveText(
      contentRenderMode === 'split' ? ['0', '1', '2', '3'] : ['all'],
    )
    await expect(field).toHaveValue('Oslo')
  })

  test(`respects providers inside custom boxes during loading in ${contentRenderMode} mode`, async ({ mount }) => {
    const props = { contentRenderMode, nested: true, loading: false }
    const bubble = await mount(BubbleLoadingOverrides, { props })
    const field = bubble.getByRole('textbox', { name: 'Field 3' })
    await field.fill('Oslo')
    const footer = bubble.getByRole('textbox', { name: 'Footer 2' })
    if (contentRenderMode === 'split') await footer.fill('Saved')
    await bubble.update({ props: { ...props, loading: true } })
    await expect.soft(bubble.locator('[data-box-type="custom"]')).toHaveCount(contentRenderMode === 'split' ? 4 : 1)
    await expect(bubble.locator('[data-type="loading"]')).toHaveCount(1)
    await expect(bubble.getByRole('textbox', { name: 'Field 0' })).toBeVisible()
    await expect(field).toHaveValue('Oslo')
    if (contentRenderMode === 'split') await expect(footer).toHaveValue('Saved')
    await bubble.update({ props })
    await expect(field).toHaveValue('Oslo')
    if (contentRenderMode === 'split') await expect(footer).toHaveValue('Saved')
  })

  test(`preserves loading overrides and original content indexes in ${contentRenderMode} mode`, async ({ mount }) => {
    const bubble = await mount(BubbleLoadingOverrides, { props: { contentRenderMode, loading: false } })
    const last = bubble.getByRole('textbox', { name: 'Field 3' })
    await last.fill('Oslo')

    await bubble.update({ props: { contentRenderMode, loading: true } })
    await expect(bubble.getByRole('textbox', { name: 'Field 0' })).toBeVisible()
    await expect(last).toHaveValue('Oslo')
    await expect(bubble.locator('[data-type="loading"]')).toHaveCount(1)
    await expect(bubble.locator('[data-box-type="box"]')).toHaveCount(contentRenderMode === 'split' ? 4 : 1)
    await expect(bubble.locator('[data-box-type="box"]:visible')).toHaveCount(contentRenderMode === 'split' ? 3 : 1)

    await bubble.update({ props: { contentRenderMode, loading: false } })
    await expect(last).toHaveValue('Oslo')
    await expect(bubble.locator('[data-type="text"]')).toHaveText(['A', 'B'])
  })

  test(`renders loading and reasoning once for multi-part content in ${contentRenderMode} mode`, async ({ mount }) => {
    const bubble = await mount(BubbleMultiPart, { props: { contentRenderMode, loading: true } })

    await expect.soft(bubble.locator('[data-type="loading"]')).toHaveCount(1)
    await expect(bubble.locator('[data-type="loading"]')).toBeVisible()
    await expect(bubble.locator('[data-type="reasoning"], [data-type="text"]')).toHaveCount(0)
    await expect(bubble.locator('[data-box-type="box"]')).toHaveCount(contentRenderMode === 'split' ? 2 : 1)
    await expect(bubble.locator('[data-box-type="box"]:visible')).toHaveCount(1)
    await expect(bubble).not.toContainText('Draft')
    await bubble.update({ props: { contentRenderMode, loading: false } })

    await expect(bubble.locator('[data-type="loading"]')).toHaveCount(0)
    await expect(bubble.locator('[data-type="reasoning"], [data-type="text"]')).toHaveText([
      /Compare routes/,
      'Final A',
      'Final B',
    ])
    await expect(bubble.getByText('Compare routes')).toBeVisible()
    await expect(bubble.locator('[data-type="text"]:visible')).toHaveText(['Final A', 'Final B'])
    await expect(bubble.locator('[data-type="tool-call"]')).toHaveCount(1)
    await expect(bubble.locator('[data-box-type="box"]')).toHaveCount(contentRenderMode === 'split' ? 2 : 1)
  })
}
