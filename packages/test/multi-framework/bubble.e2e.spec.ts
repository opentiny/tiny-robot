import type { Locator } from '@playwright/test'
import {
  expect,
  test,
  openScenario,
  toggleTheme,
  pressKeyDuringImeComposition,
  expectUnmountedCleanly,
} from './helpers/harness'

test('streams reasoning into an answer, retains details and reports the final error', async ({ page }) => {
  await openScenario(page, 'bubble')
  const reply = page.getByTestId('bubble-stream-reply')
  await expect(reply.locator('[data-type="loading"]')).toBeVisible()
  await expect(reply.locator('[data-type="reasoning"], [data-type="text"]')).toHaveCount(0)
  await page.getByRole('button', { name: 'Start analysis' }).click()
  await expect(reply.locator('[data-type="loading"]')).toHaveCount(0)
  await expect(reply.getByText('正在思考')).toBeVisible()
  await expect(reply.getByText('Check availability')).toBeVisible()
  await page.getByRole('button', { name: 'Finish reply' }).click()
  await expect(reply.getByText('已思考')).toBeVisible()
  await expect(reply.getByText('Check availability')).toBeVisible()
  const answer = reply.getByText('Available Tuesday', { exact: true })
  await expect(answer).toBeVisible()
  const box = reply.locator('[data-box-type="box"]')
  const background = () => box.evaluate((el) => getComputedStyle(el).backgroundColor)
  const lightBackground = await background()
  expect(lightBackground).not.toBe('rgba(0, 0, 0, 0)')
  const color = await answer.evaluate((el) => getComputedStyle(el).color)
  await toggleTheme(page, 'dark')
  await expect.poll(() => answer.evaluate((el) => getComputedStyle(el).color)).not.toBe(color)
  await expect.poll(background).not.toBe(lightBackground)
  await toggleTheme(page, 'light')
  await expect(box).toHaveCSS('background-color', lightBackground)
  await expect(answer).toHaveCSS('color', color)
  await page.getByRole('button', { name: 'Report error' }).click()
  await expect(reply.getByRole('alert')).toHaveText('Connection interrupted')
  await expect(answer).toBeVisible()
})

test('resolves renderer overrides within their scope and falls back after unmount', async ({ page }) => {
  await openScenario(page, 'bubble')
  const local = page.getByTestId('bubble-provider-local')
  const sibling = page.getByTestId('bubble-provider-sibling')
  await expect(local.getByRole('heading', { name: 'Schedule' })).toBeVisible()
  await expect(sibling.locator('blockquote').getByText('## Schedule', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Use reminder' }).click()
  await local.getByRole('button', { name: 'Remind me' }).click()
  await expect(page.getByTestId('bubble-provider-event')).toHaveText('remind:meeting:0:0')
  await expect(sibling.locator('blockquote').getByText('## Schedule', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Remove override' }).click()
  await expect(local.locator('blockquote').getByText('## Schedule', { exact: true })).toBeVisible()
})

test('preserves original message and content indexes for grouped messages and footer slots', async ({ page }) => {
  await openScenario(page, 'bubble')
  const list = page.getByTestId('bubble-list-messages')
  await expect(list.getByTestId('bubble-list-footer').filter({ visible: true })).toHaveText([
    'user:0',
    'assistant:1,2',
    'user:4',
  ])
  await expect(list.getByText('Internal note')).toBeHidden()
  await list.getByRole('button', { name: 'Remind me' }).click()
  await expect(page.getByTestId('bubble-list-event')).toHaveText('remind:follow-up:2:1')
})

test('submits a composed answer only on confirmation and shows the returned answer', async ({ page }) => {
  await openScenario(page, 'bubble')
  const form = page.getByTestId('bubble-question-form')
  const field = form.getByRole('textbox')
  await field.fill('上海')
  await pressKeyDuringImeComposition(field)
  await expect(field).toBeEditable()
  await expect(page.getByTestId('bubble-question-result')).toHaveText('')
  await form.getByRole('button', { name: '提交' }).press('Enter')
  await expect(page.getByTestId('bubble-question-result')).toHaveText('上海')
  const result = form.getByRole('region', { name: '提交结果' })
  await expect(result).toBeVisible()
  await expect(result).toContainText('上海')
  await form.getByRole('button', { name: '收起所有问题' }).click()
  await expect(form.getByLabel('提交结果')).toBeHidden()
  const expand = form.getByRole('button', { name: '展开所有问题' })
  await expect(expand).toHaveAttribute('aria-expanded', 'false')
  await expand.click()
  await expect(result).toBeVisible()
  await expect(result).toContainText('上海')
})

test('keeps drafts on their own messages when a streamed reply receives its server ID', async ({ page }) => {
  await openScenario(page, 'bubble')
  const cards = page.getByTestId('bubble-trips').locator('[data-type="ask-user"]')
  const north = cards.filter({ hasText: 'North' }).getByRole('textbox')
  const south = cards.filter({ hasText: 'South' })
  await north.fill('London')
  await south.getByRole('textbox').fill('Oslo')
  await page.getByRole('button', { name: 'Confirm trip ID' }).click()
  await expect(north).toHaveValue('London')
  await expect(south.getByRole('textbox')).toHaveValue('Oslo')
  await south.getByRole('button', { name: '提交' }).click()
  await expect(page.getByTestId('bubble-confirmed-trip')).toHaveText('server-South: Oslo')
  await expect(north).toHaveValue('London')
})

test('routes approval by keyboard to the correct tool and displays its returned result', async ({ page }) => {
  await openScenario(page, 'bubble')
  const tools = page.getByTestId('bubble-tools-messages')
  await tools.getByRole('button', { name: '允许' }).press('Space')
  await expect(page.getByTestId('bubble-tools-event')).toHaveText('tool-call:resume:book')
  await page.getByRole('button', { name: 'Return result' }).click()
  const call = tools.locator('[data-type="tool-call"]').filter({ hasText: 'book_room' })
  await expect(call).toContainText('已调用')
  await expect(call.getByText(/Room 301/)).toBeVisible()
  await expect(tools.getByRole('button', { name: '允许' })).toHaveCount(0)
})

test('unmounts the conversation and starts a fresh interaction on remount', async ({ page, pageErrorGuard }) => {
  await openScenario(page, 'bubble')
  const field = page.getByTestId('bubble-question-form').getByRole('textbox')
  await field.fill('Draft')
  await expectUnmountedCleanly(page, 'bubble-host-toggle', page.getByTestId('bubble-host-content'), pageErrorGuard)
  await page.getByTestId('bubble-host-toggle').click()
  await expect(field).toHaveValue('')
})

test('leaves the answer editable when the host declines the submitted state', async ({ page }) => {
  await openScenario(page, 'bubble')
  const form = page.getByTestId('bubble-question-form')
  const field = form.getByRole('textbox')
  const accept = page.getByRole('checkbox', { name: 'Accept question updates' })
  await accept.uncheck()
  await field.fill('杭州')
  await form.getByRole('button', { name: '提交' }).click()
  await expect(page.getByTestId('bubble-question-result')).toHaveText('杭州')
  await expect(field).toBeEditable()
  await expect(field).toHaveValue('杭州')
  await accept.check()
  await field.fill('上海')
  await form.getByRole('button', { name: '提交' }).click()
  await expect(form.getByRole('region', { name: '提交结果' })).toContainText('上海')
})

test('keeps following and manual scroll commands independent across lists', async ({ page }) => {
  await openScenario(page, 'bubble')
  const live = page.getByTestId('bubble-scroll-live')
  const archive = page.getByTestId('bubble-scroll-archive')
  const gap = (list: Locator) => list.evaluate((el) => el.scrollHeight - el.clientHeight - el.scrollTop)
  const height = () => live.evaluate((el) => el.scrollHeight)
  const append = async () => {
    const before = await height()
    await page.getByRole('button', { name: 'Append updates' }).click()
    await expect.poll(height).toBeGreaterThan(before)
    await expect.poll(() => gap(live)).toBeLessThanOrEqual(1)
  }
  await expect.poll(() => live.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeGreaterThan(100)
  await expect.poll(() => gap(live)).toBeLessThanOrEqual(1)
  const initial = await gap(archive)
  expect(initial).toBeGreaterThan(100)
  await append()
  await expect(live).toContainText('Next update')
  await expect.poll(() => gap(archive)).toBeGreaterThan(initial)
  await page.getByRole('button', { name: 'Go to latest' }).click()
  await expect.poll(() => gap(archive)).toBeLessThanOrEqual(1)
  await append()
  await expect.poll(() => gap(archive)).toBeGreaterThan(20)
})
