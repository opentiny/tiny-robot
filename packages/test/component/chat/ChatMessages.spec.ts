import { expect, test } from '@playwright/experimental-ct-vue'
import type { ChatMessageItem } from '../../../chat/src/types'
import ChatMessagesFixture from './ChatMessages.fixture.vue'

test.describe('ChatMessages error renderer', () => {
  test('uses the built-in error renderer by default', async ({ mount }) => {
    const component = await mount(ChatMessagesFixture)
    const messages = component.getByTestId('default-chat-messages')

    await expect(messages.getByRole('alert')).toHaveCount(1)
    await expect(messages.getByRole('alert')).toHaveText('Chat provider failed')
  })

  test('uses a configured custom error renderer instead of the built-in renderer', async ({ mount }) => {
    const component = await mount(ChatMessagesFixture)
    const messages = component.getByTestId('custom-chat-messages')

    await expect(messages.getByTestId('custom-chat-error')).toHaveCount(1)
    await expect(messages.getByTestId('custom-chat-error')).toHaveText('Chat provider failed')
    await expect(messages.getByRole('alert')).toHaveCount(0)
  })

  test('disables the default error renderer when configured with null', async ({ mount }) => {
    const component = await mount(ChatMessagesFixture)
    const messages = component.getByTestId('disabled-chat-messages')

    await expect(messages.getByRole('alert')).toHaveCount(0)
    await expect(messages.getByTestId('custom-chat-error')).toHaveCount(0)
  })
})

test('keeps only the current Skill group active while the Chat request continues after a tool result', async ({
  mount,
}) => {
  const messages: ChatMessageItem[] = ['previous', 'current'].flatMap((id): ChatMessageItem[] => [
    { role: 'user', content: '查天气' },
    {
      role: 'assistant',
      tool_calls: [
        {
          id,
          type: 'function',
          function: { name: 'read_skill_file', arguments: '{"skillName":"weather","path":"guide.md"}' },
        },
      ],
    },
    { role: 'tool', tool_call_id: id, content: '{"file":{"path":"guide.md"}}' },
  ])
  const component = await mount(ChatMessagesFixture, {
    props: { messages, request: { state: 'processing' } },
  })
  const summaries = component.getByTestId('default-chat-messages').locator('.tr-bubble__skill-activity .summary')
  await expect(summaries).toHaveText(['已读取 1 个文件', '正在处理 Skill'])

  await component.update({ props: { messages, request: { state: 'completed' } } })
  await expect(summaries).toHaveText(['已读取 1 个文件', '已读取 1 个文件'])

  const interrupted: ChatMessageItem[] = [
    ...messages,
    { role: 'assistant', reasoning_content: '继续核对资料。', state: { thinking: true } },
  ]
  await component.update({ props: { messages: interrupted, request: { state: 'processing' } } })
  await expect(summaries).toHaveText(['已读取 1 个文件', '正在思考'])
  await component.update({ props: { messages: interrupted, request: { state: 'aborted' } } })
  await expect(summaries).toHaveText(['已读取 1 个文件', '已读取 1 个文件'])
  const currentCard = component.getByTestId('default-chat-messages').locator('.tr-bubble__skill-activity').last()
  await currentCard.getByRole('button', { name: /^Skill/ }).click()
  await expect(currentCard.getByRole('button', { name: '已思考，展开思考' })).toBeVisible()
})
