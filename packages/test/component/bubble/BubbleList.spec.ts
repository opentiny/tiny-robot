import { expect, test } from '@playwright/experimental-ct-vue'
import type { Locator } from '@playwright/test'
import { maxScrollDisplacement } from '../../playwright/scroll-position'
import BubbleUpdates from './BubbleUpdates.fixture.vue'
import BubbleListDrafts from './BubbleListDrafts.fixture.vue'
import BubbleListMessages from './BubbleListMessages.fixture.vue'
import BubbleListFixture from './BubbleList.fixture.vue'

const distanceToBottom = (scroller: Locator) =>
  scroller.evaluate((element) => element.scrollHeight - element.clientHeight - element.scrollTop)

const expectAtBottom = async (scroller: Locator) => {
  await expect.poll(() => distanceToBottom(scroller)).toBeLessThanOrEqual(1)
}

const waitForStableScroll = (scroller: Locator) =>
  scroller.evaluate(
    (element) =>
      new Promise<void>((resolve) => {
        let previous = element.scrollTop
        let stableFrames = 0
        const check = () => {
          const current = element.scrollTop
          stableFrames = current === previous ? stableFrames + 1 : 0
          previous = current
          if (stableFrames >= 3) resolve()
          else requestAnimationFrame(check)
        }
        requestAnimationFrame(check)
      }),
  )

test.describe('BubbleList', () => {
  test('cleans a selection spanning messages in the same list', async ({ mount }) => {
    const list = await mount(BubbleListMessages, {
      props: {
        messages: [
          { role: 'user', content: 'One' },
          { role: 'assistant', content: 'Two' },
        ],
      },
    })
    const text = await list.evaluate((root) => {
      const selection = window.getSelection()!
      selection.selectAllChildren(root)
      const data = new DataTransfer()
      root.dispatchEvent(new ClipboardEvent('copy', { bubbles: true, cancelable: true, clipboardData: data }))
      selection.removeAllRanges()
      return data.getData('text/plain').trim()
    })
    expect(text).toBe('One\nTwo')
  })

  test('keeps local drafts with their messages when a slot reorders the list on mount', async ({ mount }) => {
    const list = await mount(BubbleListDrafts)
    const fields = list.getByRole('textbox')
    await expect(fields.first()).toHaveAccessibleName('South')
    await expect(fields.first()).toHaveValue('Oslo')
    await expect(fields.last()).toHaveAccessibleName('North')
    await expect(fields.last()).toHaveValue('London')

    await fields.last().fill('Edinburgh')
    await list.getByRole('button', { name: 'Reverse' }).click()
    await expect(fields.first()).toHaveAccessibleName('North')
    await expect(fields.first()).toHaveValue('Edinburgh')
    await expect(fields.last()).toHaveAccessibleName('South')
    await expect(fields.last()).toHaveValue('Oslo')
  })

  test('keeps drafts with their messages when the list reorders before Suspense resolves', async ({ mount }) => {
    const list = await mount(BubbleListDrafts, { props: { pending: true } })
    const fields = list.getByRole('textbox')
    await expect(fields.first()).toHaveAccessibleName('South')
    await expect(fields.first()).toHaveValue('Oslo')
    await expect(fields.last()).toHaveAccessibleName('North')
    await expect(fields.last()).toHaveValue('London')
  })

  test('retains a locally restored draft across reordering before Suspense resolves', async ({ mount }) => {
    const list = await mount(BubbleListDrafts, { props: { pending: true, restoredDraft: 'Edinburgh' } })
    const fields = list.getByRole('textbox')
    await expect(fields.first()).toHaveAccessibleName('South')
    await expect(fields.first()).toHaveValue('Oslo')
    await expect(fields.last()).toHaveAccessibleName('North')
    await expect(fields.last()).toHaveValue('Edinburgh')
  })

  test('renders each message once after reordering around duplicate IDs', async ({ mount }) => {
    const messages = ['A', 'B', 'C', 'D'].map((content, index) => ({
      role: 'assistant',
      id: index === 1 || index === 2 ? 'duplicate' : content,
      content,
    }))
    const list = await mount(BubbleListMessages, { props: { messages } })
    await list.update({ props: { messages: [messages[3], messages[1], messages[2], messages[0]] } })
    await expect(list.locator('[data-type="text"]')).toHaveText(['D', 'B', 'C', 'A'])
  })

  test('keeps one loading indicator per pending multipart message in a shared box', async ({ mount }) => {
    const messages = ['North', 'South'].map((id) => ({
      id,
      role: 'assistant',
      loading: true,
      content: [id, 'route'].map((text) => ({ type: 'text', text })),
    }))
    const list = await mount(BubbleListMessages, { props: { messages } })
    const box = list.locator('[data-box-type="box"]')
    await expect(box).toHaveCount(1)
    await expect(box.locator('[data-type="loading"]:visible')).toHaveCount(2)

    await list.update({ props: { messages: [messages[0], { ...messages[1], loading: false }] } })
    await expect(box.locator('[data-type="loading"]')).toBeVisible()
    await expect(box.locator('[data-type="text"]')).toHaveText(['South', 'route'])
  })

  test('groups messages by the default divider strategy', async ({ mount }) => {
    const component = await mount(BubbleListFixture)
    const list = component.getByTestId('divider-list')

    await expect(list.getByTestId('list-prefix')).toHaveText([
      'user:0:1',
      'assistant:1,2:2',
      'user:3:1',
      'assistant:4:1',
    ])
    await expect(list.locator('[data-role]:not([data-shape])')).toHaveCount(4)
  })

  test('forwards every named slot with original message indexes', async ({ mount }) => {
    const component = await mount(BubbleListFixture)
    const list = component.getByTestId('divider-list')

    await expect(list.getByTestId('list-suffix')).toHaveText(['user:0', 'assistant:1,2', 'user:3', 'assistant:4'])
    await expect(list.getByTestId('list-after')).toHaveCount(4)
    await expect(list.getByTestId('list-footer')).toHaveText([
      'user:0:undefined',
      'assistant:1,2:undefined',
      'user:3:undefined',
      'assistant:4:undefined',
    ])
  })

  test('groups consecutive roles while isolating adjacent hidden roles', async ({ mount }) => {
    const component = await mount(BubbleListFixture)
    const list = component.getByTestId('consecutive-list')

    await expect(list.getByTestId('consecutive-group')).toHaveText(['assistant:0,1', 'secret:2,3', 'user:4'])
    await expect(list.locator('[data-role]:not([data-shape])')).toHaveCount(3)
    await expect(list.locator('[data-role]:not([data-shape])').nth(1)).toBeHidden()
  })

  test('uses fallbackRole configuration and the list contentResolver', async ({ mount }) => {
    const component = await mount(BubbleListFixture)
    const bubble = component.getByTestId('fallback-list').locator('[data-role]:not([data-shape])')

    await expect(bubble).toHaveAttribute('data-placement', 'end')
    await expect(bubble.locator('[data-box-type="box"]')).toHaveAttribute('data-shape', 'rounded')
    await expect(bubble).toContainText('Resolved fallback')
  })

  test('keeps a grouped message error between its own content and the next message', async ({ mount }) => {
    const component = await mount(BubbleListFixture)
    const list = component.getByTestId('error-list')

    await expect(list.locator('[data-type="text"], [role="alert"]')).toHaveText([
      'First partial answer',
      'First answer failed',
      'Second answer',
    ])
    await expect(list.getByRole('alert')).toHaveCount(1)
  })

  test('preserves non-contiguous custom indexes and maps state events globally', async ({ mount }) => {
    const component = await mount(BubbleListFixture)
    const list = component.getByTestId('custom-list')

    await expect(list.getByTestId('custom-indexes')).toHaveText('2,0')
    await expect(list.getByTestId('test-content-renderer')).toHaveCount(2)

    await list.getByRole('button', { name: 'Update bubble state' }).first().click()
    await expect(list.getByTestId('list-state-output')).toHaveText(
      JSON.stringify({ key: 'expanded', value: true, contentIndex: 0, messageIndex: 2 }),
    )
  })

  test('maps custom bubble events back to the original message index', async ({ mount }) => {
    const component = await mount(BubbleListFixture)
    const list = component.getByTestId('custom-list')

    await list.getByRole('button', { name: 'Retry bubble' }).nth(1).click()
    await expect(list.getByTestId('list-event-output')).toHaveText(
      JSON.stringify({ name: 'retry', payload: { source: 'renderer' }, contentIndex: 0, messageIndex: 0 }),
    )
  })

  test('exposes scrollToBottom and auto-scrolls a newly appended user message', async ({ mount }) => {
    const component = await mount(BubbleListFixture)
    const section = component.getByTestId('scroll-section')
    const list = section.getByTestId('scroll-list')

    await list.evaluate((element) => {
      element.scrollTop = 0
    })
    await section.getByRole('button', { name: 'Scroll to bottom' }).click()
    await expectAtBottom(list)

    await waitForStableScroll(list)
    await list.evaluate((el) => {
      el.scrollTop = 0
    })
    await waitForStableScroll(list)
    await section.getByRole('button', { name: 'Grow rendered content' }).click()
    await expect(section.getByTestId('late-rendered-block')).toHaveCSS('height', '336px')
    await waitForStableScroll(list)
    await expect(list).toHaveJSProperty('scrollTop', 0)
    await section.getByRole('button', { name: 'Append user message' }).click()
    await expect(list).toContainText('Latest user message')
    await expectAtBottom(list)
  })

  test('keeps the public root as the padded scroll container', async ({ mount }) => {
    const component = await mount(BubbleListFixture)
    const list = component.getByTestId('scroll-list')

    await expect(list).toHaveCSS('overflow-y', 'auto')
    await expect(list).toHaveCSS('padding-top', '12px')
    const inset = await list.evaluate(
      (el) =>
        el.querySelector('[data-role]')!.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop,
    )
    expect(inset).toBeCloseTo(12, 0)
    await expect.poll(() => list.evaluate((element) => element.clientHeight)).toBeLessThanOrEqual(220)
  })

  test('follows large asynchronously rendered content growth', async ({ mount }) => {
    const component = await mount(BubbleListFixture)
    const section = component.getByTestId('scroll-section')
    const list = section.getByTestId('scroll-list')
    const renderedBlock = section.getByTestId('late-rendered-block')

    await expectAtBottom(list)
    await expect(renderedBlock).toHaveCSS('height', '16px')
    await section.getByRole('button', { name: 'Grow rendered content' }).click()
    await expect(renderedBlock).toHaveCSS('height', '336px')
    await expectAtBottom(list)
  })

  test('preserves the reading position when rendered content grows after an upward scroll', async ({ mount }) => {
    const component = await mount(BubbleListFixture)
    const section = component.getByTestId('scroll-section')
    const list = section.getByTestId('scroll-list')
    const renderedBlock = section.getByTestId('late-rendered-block')

    await expectAtBottom(list)
    await expect(renderedBlock).toHaveCSS('height', '16px')
    await waitForStableScroll(list)
    await list.evaluate((element) => {
      element.scrollTop = element.scrollHeight - element.clientHeight - 100
      element.dispatchEvent(new Event('scroll'))
    })
    await list.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())))
    const before = await list.evaluate((element) => element.scrollTop)

    await section.getByRole('button', { name: 'Grow rendered content' }).click()
    await expect(renderedBlock).toHaveCSS('height', '336px')
    expect(await maxScrollDisplacement(list, before)).toBeLessThanOrEqual(0.5)
  })

  test('reactively disables and restores following', async ({ mount }) => {
    const component = await mount(BubbleListFixture)
    const section = component.getByTestId('scroll-section')
    const list = section.getByTestId('scroll-list')

    await expectAtBottom(list)
    await section.getByRole('button', { name: 'Toggle BubbleList auto scroll' }).click()
    const before = await list.evaluate((el) => el.scrollTop)
    await section.getByRole('button', { name: 'Grow rendered content' }).click()
    await expect(section.getByTestId('late-rendered-block')).toHaveCSS('height', '336px')
    expect(await maxScrollDisplacement(list, before)).toBeLessThanOrEqual(0.5)
    expect(await distanceToBottom(list)).toBeGreaterThan(100)
    await section.getByRole('button', { name: 'Toggle BubbleList auto scroll' }).click()
    await expectAtBottom(list)
  })
})

test('keeps the manual scroll command available while automatic following is disabled', async ({ mount }) => {
  const host = await mount(BubbleListFixture)
  const list = host.getByTestId('scroll-list')
  await expectAtBottom(list)
  await host.getByRole('button', { name: 'Toggle BubbleList auto scroll' }).click()
  const before = await list.evaluate((el) => el.scrollTop)
  await host.getByRole('button', { name: 'Grow rendered content' }).click()
  await expect(host.getByTestId('late-rendered-block')).toHaveCSS('height', '336px')
  expect(await maxScrollDisplacement(list, before)).toBeLessThanOrEqual(0.5)
  expect(await distanceToBottom(list)).toBeGreaterThan(100)
  await host.getByRole('button', { name: 'Scroll to bottom' }).click()
  await expectAtBottom(list)
})

test('recomputes box callbacks and footer indexes after regrouping and replacing the resolver', async ({ mount }) => {
  const host = await mount(BubbleUpdates)
  const boxes = host.getByTestId('test-box-renderer')
  const footer = host.getByTestId('footer')
  await expect(boxes).toHaveAttribute('data-item', 'group')
  await expect(boxes).toHaveAttribute('data-index', 'undefined')
  await expect(footer).toHaveText(['0,1/all'])
  await host.getByRole('button', { name: 'Change divider' }).click()
  await expect(footer).toHaveText(['0/0', '0/1', '1/0', '1/1'])
  await expect(boxes.nth(1)).toHaveAttribute('data-item', 'action')
  await expect(boxes.nth(1)).toHaveAttribute('data-index', '1')
  await host.getByRole('button', { name: 'Toggle split' }).click()
  await expect(footer).toHaveText(['0/all', '1/all'])
  await expect(boxes.first()).toHaveAttribute('data-index', '0')
  await expect(host.getByTestId('test-content-renderer')).toHaveCount(2)
  await host.getByRole('button', { name: 'Toggle resolver' }).click()
  await expect(host.locator('[data-box-type="box"] [data-type="text"]')).toHaveText(['First', 'Second'])
  await expect(host.getByTestId('test-content-renderer')).toHaveCount(0)
})

test('delivers updated global and content indexes after reversing and removing messages', async ({ mount }) => {
  const host = await mount(BubbleUpdates)
  const first = host.getByTestId('test-content-renderer').filter({ hasText: 'Edit First' })
  const action = first.getByRole('button', { name: 'Retry bubble' })
  const event = async () => JSON.parse(await host.getByTestId('last').innerText())
  const checkState = async (messageIndex: number) => {
    await first.getByRole('button', { name: 'Update bubble state' }).click()
    const payload = { key: 'expanded', value: true }
    const indexes = { messageIndex, contentIndex: 1 }
    expect(await event()).toEqual({ name: 'state:update', payload, ...indexes })
    expect(JSON.parse(await host.getByTestId('change').innerText())).toEqual({ ...payload, ...indexes })
  }
  await host.getByRole('button', { name: 'Reverse order' }).click()
  await action.click()
  expect(await event()).toEqual({ name: 'retry', payload: { source: 'renderer' }, messageIndex: 1, contentIndex: 1 })
  await checkState(1)
  await host.getByRole('button', { name: 'Remove first' }).click()
  await action.click()
  expect(await event()).toEqual({ name: 'retry', payload: { source: 'renderer' }, messageIndex: 0, contentIndex: 1 })
  await checkState(0)
})

test('does not send an action to the wrong message when a custom group omits its index', async ({ mount }) => {
  const host = await mount(BubbleUpdates)
  await host.getByRole('button', { name: 'Drop second index' }).click()
  await expect(host.getByTestId('footer')).toHaveText('0/all')
  const buttons = host.getByRole('button', { name: 'Retry bubble' })
  await buttons.nth(1).click()
  const updates = host.getByRole('button', { name: 'Update bubble state' })
  await updates.nth(1).click()
  await expect(host.getByTestId('last')).toBeEmpty()
  await expect(host.getByTestId('change')).toBeEmpty()
  await updates.first().click()
  await expect(host.getByTestId('change')).toContainText('"messageIndex":0')
  await buttons.first().click()
  expect(JSON.parse(await host.getByTestId('last').innerText())).toMatchObject({ name: 'retry', messageIndex: 0 })
})
