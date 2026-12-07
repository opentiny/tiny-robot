import { expect, test } from '@playwright/experimental-ct-vue'
import ChatBubbleActionSlotFixture from './ChatBubbleActionSlot.fixture.vue'
import ChatMessageEditFixture from './ChatMessageEdit.fixture.vue'
import ChatStreamingActionsFixture from './ChatStreamingActions.fixture.vue'

for (const standalone of [true, false]) {
  test(`${standalone ? 'TrChatUI' : 'TrChat'} forwards bubble action slot context, disabled and open state`, async ({
    mount,
  }) => {
    const component = await mount(ChatBubbleActionSlotFixture, { props: { standalone, disabled: true } })
    const trigger = component.getByRole('button', { name: 'View source', exact: true })
    await expect(trigger).toBeDisabled()
    await component.update({ props: { standalone, disabled: false } })
    await trigger.click()
    await expect(component.getByRole('status')).toHaveText('Guide')
    await expect(component.locator('.tr-chat-bubble-actions')).toHaveClass(/is-open/)
    await component.getByRole('button', { name: 'Close source', exact: true }).click()
    await expect(component.getByRole('status')).toHaveCount(0)
    await expect(component.locator('.tr-chat-bubble-actions')).not.toHaveClass(/is-open/)
  })
}

test('an open slot keeps historical hover actions visible after focus and pointer leave', async ({ mount }) => {
  const component = await mount(ChatBubbleActionSlotFixture, { props: { standalone: true, historical: true } })
  const actions = component.locator('.tr-chat-bubble-actions:not(.is-latest)')
  await expect(actions).toHaveCSS('opacity', '0')
  await component.getByText('Answer', { exact: true }).hover()
  await component.getByRole('button', { name: 'View source' }).click()
  await component.getByRole('button', { name: 'Outside actions' }).click()
  await expect(actions).toHaveCSS('opacity', '1')
  await component.getByRole('button', { name: 'Close source' }).click()
  await component.getByRole('button', { name: 'Outside actions' }).click()
  await expect(actions).toHaveCSS('opacity', '0')
})

test('controlled assistant actions stay hidden while its message is streaming', async ({ mount }) => {
  const component = await mount(ChatStreamingActionsFixture)
  const copy = component.getByRole('button', { name: '复制', exact: true })

  await expect(copy).not.toBeVisible()
  await component.getByRole('button', { name: 'Finish response' }).click()
  await expect(copy).toBeVisible()
})

for (const rejectEdit of [false, true]) {
  test(`Runtime ${rejectEdit ? 'rejection' : 'synchronous error'} leaves the edit draft usable`, async ({ mount }) => {
    const component = await mount(ChatMessageEditFixture, { props: { rejectEdit } })
    await component.getByRole('button', { name: '编辑', exact: true }).click()
    const editor = component.getByRole('textbox', { name: '编辑消息' })
    await editor.fill('Draft')
    const save = component.getByRole('button', { name: '保存', exact: true })
    await save.click()
    await expect(component.getByTestId('runtime-error')).toHaveText('edit-message:Error: Edit failed')
    await expect(component.getByTestId('edit')).toHaveText('u1:Draft')
    await expect(component.getByRole('button', { name: 'Accept edit' })).toHaveCount(0)
    await expect(editor).toHaveValue('Draft')
    await expect(save).toBeEnabled()
    await component.getByRole('button', { name: '取消', exact: true }).click()
    await expect(editor).toHaveCount(0)
    await expect(component.getByText('Original question')).toBeVisible()
    if (!rejectEdit) {
      await component.getByRole('button', { name: '重新生成', exact: true }).click()
      await expect(component.getByTestId('regenerate')).toHaveText('a1')
      await expect(component.getByTestId('runtime-error')).toHaveText('regenerate-message:Error: Regenerate failed')
    }
  })
}

test('controlled edit ignores IME shortcuts and a late save acknowledgment from a previous session', async ({
  mount,
}) => {
  const component = await mount(ChatMessageEditFixture, { props: { controlled: true } })
  const edit = component.getByRole('button', { name: '编辑', exact: true })
  const editor = component.getByRole('textbox', { name: '编辑消息' })
  await edit.click()
  await editor.fill('First edit')
  await editor.dispatchEvent('keydown', { key: 'Escape', isComposing: true })
  await editor.dispatchEvent('keydown', { key: 'Enter', ctrlKey: true, isComposing: true })
  await expect(editor).toHaveValue('First edit')
  await expect(component.getByTestId('edit')).toHaveText(':')
  await editor.press('Control+Enter')
  await expect(component.getByTestId('edit')).toHaveText('u1:First edit')
  await expect(editor).toBeDisabled()

  await component.update({ props: { conversationId: 'second' } })
  await expect(editor).toHaveCount(0)
  await component.update({ props: { conversationId: 'first' } })
  await edit.click()
  await editor.fill('Second edit')
  const accept = component.getByRole('button', { name: 'Accept edit' })
  await accept.click()
  await expect(editor).toHaveValue('Second edit')
  await expect(editor).toBeEnabled()
  await component.getByRole('button', { name: '保存', exact: true }).click()
  await expect(component.getByTestId('edit')).toHaveText('u1:Second edit')
  await accept.click()
  await expect(editor).toHaveCount(0)
})
