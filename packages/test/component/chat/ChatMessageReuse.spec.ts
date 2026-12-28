import { expect, test } from '@playwright/experimental-ct-vue'
import ChatMessageReuseFixture from './ChatMessageReuse.fixture.vue'

test('streaming one message does not make renderers of other messages recompute', async ({ mount }) => {
  const component = await mount(ChatMessageReuseFixture)
  const message = (id: string) => component.locator(`[data-message="${id}"]`)
  await expect(message('assistant-2')).toHaveText('Streaming')

  await component.getByTestId('append').click()
  await component.getByTestId('append').click()

  await expect(message('assistant-2')).toHaveText('Streaming..')
  for (const id of ['user-1', 'assistant-1', 'user-2']) await expect(message(id)).toHaveAttribute('data-count', '1')
})

test('changing a historical message still updates its renderer', async ({ mount }) => {
  const component = await mount(ChatMessageReuseFixture)
  await component.getByTestId('edit-history').click()
  await expect(component.locator('[data-message="assistant-1"]')).toHaveText('Edited answer')
})

test('changing a message that is not reactive is shown when the list updates', async ({ mount }) => {
  const component = await mount(ChatMessageReuseFixture)
  await expect(component.locator('[data-message="assistant-raw"]')).toHaveText('Raw answer')

  await component.getByTestId('edit-raw').click()

  await expect(component.locator('[data-message="assistant-raw"]')).toHaveText('Edited raw answer')
})

test('resubmitting messages shows data that was updated through its original reference', async ({ mount }) => {
  const component = await mount(ChatMessageReuseFixture)
  await expect(component.getByRole('alert')).toHaveText('Request failed')

  await component.getByTestId('resubmit').click()

  await expect(component.getByRole('alert')).toHaveText('Request timed out')
})

test('moving a field into nested state updates the renderer', async ({ mount }) => {
  const component = await mount(ChatMessageReuseFixture)
  const message = component.locator('[data-message="assistant-loading"]')
  await expect(component.locator('[data-message="assistant-1"]')).toBeVisible()
  await expect(message).toHaveCount(0)

  await component.getByTestId('move-loading').click()

  await expect(message).toHaveText('Loaded answer')
})

test('messages holding accessors that depend on their reactive proxy are rendered', async ({ mount }) => {
  const component = await mount(ChatMessageReuseFixture)
  await expect(component.locator('[data-message="assistant-accessor"]')).toHaveText('Accessor answer')
})
