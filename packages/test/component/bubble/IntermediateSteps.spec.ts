import Inspection from '../../../../docs/demos/bubble/intermediate-steps.vue'
import { expect, test } from '@playwright/experimental-ct-vue'
import IntermediateSteps from './IntermediateSteps.fixture.vue'

const call = (id: string, name = id) => ({ id, type: 'function', function: { name, arguments: '{}' } })
const result = (id: string, content: string) => ({ role: 'tool', tool_call_id: id, content })

test('part renderer keeps the original tool order and associates results within each batch', async ({ mount }) => {
  const component = await mount(IntermediateSteps, {
    props: {
      messages: [
        {
          role: 'assistant',
          id: 'a',
          reasoning_content: '检查权限',
          content: '开始巡检',
          tool_calls: [call('a1'), call('a2')],
        },
        result('a2', 'second'),
        result('a1', 'first'),
        { role: 'assistant', id: 'b', tool_calls: [call('a1')] },
        result('a1', 'third'),
      ],
    },
  })
  await expect(component.locator('output')).toHaveText(['a/0/a1/first', 'a/1/a2/second', 'b/0/a1/third'])
  await expect(component.getByText('开始巡检')).toBeVisible()
  await expect(component.getByText('检查权限')).toBeVisible()
})

test('alternating steps merge after approval without hiding the action or resetting an expanded group', async ({
  mount,
}) => {
  const props = (status: string) => ({
    collapse: true,
    messages: [
      { role: 'user', content: '巡检' },
      { role: 'assistant', reasoning_content: '准备检查', tool_calls: [call('load_skills')] },
      result('load_skills', '{}'),
      {
        role: 'assistant',
        reasoning_content: '需要访问权限',
        tool_calls: [call('read'), call('check')],
        state: { toolCall: { read: { status }, check: { status: 'running' } } },
      },
      { role: 'assistant', content: '检查完毕' },
    ],
  })
  const component = await mount(IntermediateSteps, { props: props('awaiting-approval') })
  const groups = component.getByRole('button', { name: /调用.*次工具/ })
  await expect(groups).toHaveCount(2)
  await expect(component.getByText('准备检查')).toBeHidden()
  await groups.first().click()
  await expect(component.getByText('准备检查')).toBeVisible()
  await component.getByRole('button', { name: '允许', exact: true }).click()
  await expect(component.getByTestId('event')).toHaveText(
    JSON.stringify({
      name: 'tool-call:resume',
      payload: { toolCallId: 'read' },
      contentIndex: 0,
      messageIndex: 3,
    }),
  )
  await expect(component.getByRole('button', { name: '允许', exact: true })).toBeVisible()
  await component.update({ props: props('denied') })
  await expect(groups).toHaveCount(1)
  await expect(groups).toContainText('3 次工具')
  await expect(component.getByText('已拒绝', { exact: false })).toBeVisible()
  await expect(component.getByText('检查完毕')).toBeVisible()
})

test('keeps every text until both stop and normal turn completion, preserving all continued answer parts', async ({
  mount,
}) => {
  const props = (reason: string | null, completed = true) => ({
    collapse: true,
    messages: [
      { role: 'assistant', content: '进度说明', tool_calls: [call('read_skill_file')] },
      result('read_skill_file', '{}'),
      { role: 'assistant', content: '第一段结果', metadata: { choices: [{ finish_reason: 'length' }] } },
      {
        role: 'assistant',
        content: [
          { type: 'text', text: '第二段结果' },
          { type: 'text', text: '第三段结果' },
        ],
        metadata: { choices: [{ index: 0, finish_reason: reason }], completedAt: completed ? 123 : undefined },
      },
    ],
  })
  const component = await mount(IntermediateSteps, { props: props(null, false) })
  for (const reason of ['tool_calls', 'function_call', 'length', 'content_filter', 'unknown', null, 'stop']) {
    await component.update({ props: props(reason, reason !== 'stop') })
    await expect(component.getByText('进度说明')).toBeVisible()
  }
  await component.update({ props: props('stop') })
  await expect(component.getByText('进度说明')).toBeHidden()
  for (const text of ['第一段结果', '第二段结果', '第三段结果']) await expect(component.getByText(text)).toBeVisible()
  await component.getByRole('button', { name: /1 次工具/ }).click()
  await expect(component.getByText('进度说明')).toBeVisible()
})

test('a parallel ask_user stays in call order with its draft intact when another approval resolves', async ({
  mount,
}) => {
  const question = {
    heading: '选择区域',
    questions: [
      {
        id: 'zone',
        question: '检查哪个区域？',
        options: [{ label: '华东' }, { label: '华北' }],
        multiSelect: false,
        allowCustom: false,
      },
    ],
  }
  const ask = { id: 'q', type: 'function', function: { name: 'ask_user', arguments: JSON.stringify(question) } }
  const props = (status: string) => ({
    collapse: true,
    messages: [
      {
        role: 'assistant',
        id: 'query',
        content: [{ type: 'ask_user', ...question }],
        tool_calls: [call('load_skills'), call('read'), ask, call('list_skill_files')],
        state: {
          askUserRuntime: { toolCallId: 'q' },
          toolCall: { read: { status }, q: { status: 'awaiting-approval' } },
        },
      },
    ],
  })
  const component = await mount(IntermediateSteps, { props: props('awaiting-approval') })
  await expect(component.getByRole('button', { name: '允许', exact: true })).toHaveCount(1)
  await component.getByText('华东', { exact: true }).click()
  await component.update({ props: props('success') })
  await expect(component.getByRole('radio', { name: '华东' })).toBeChecked()
  const items = component.locator('button[aria-expanded], [data-type="ask-user"]')
  await expect(items).toHaveCount(3)
  await expect(items.first()).toContainText('2 次工具')
  await expect(items.nth(1)).toContainText('选择区域')
  await expect(items.last()).toContainText('1 次工具')
})

test('reactive policy keeps legacy cards, pending actions and final answer visible', async ({ mount }) => {
  const props = (compact: boolean, completed = false) => ({
    policy: true,
    compact,
    messages: [
      { role: 'assistant', reasoning_content: '分析请求', tool_calls: [call('agent')] },
      { role: 'assistant', name: 'report', content: '巡检报告', tool_calls: [call('export')] },
      {
        role: 'assistant',
        tool_calls: [call('publish')],
        state: { toolCall: { publish: { status: 'awaiting-approval' } } },
      },
      ...(completed
        ? [
            {
              role: 'assistant',
              content: '最终结论',
              metadata: { completedAt: 100, choices: [{ finish_reason: 'stop' }] },
            },
          ]
        : []),
    ],
  })
  const component = await mount(IntermediateSteps, { props: props(false) })
  await expect(component.getByText('分析请求')).toBeVisible()
  await component.update({ props: props(true) })
  await expect(component.getByText('分析请求')).toBeHidden()
  await expect(component.getByText('/0/agent/')).toBeVisible()
  await component.update({ props: props(true, true) })
  await expect(component.getByText('/0/agent/')).toBeHidden()
  await expect(component.getByText('/0/publish/')).toBeVisible()
  await expect(component.locator('article')).toHaveText(['巡检报告'])
  await expect(component.getByText('最终结论')).toBeVisible()
})

test('Kit streaming demo keeps progress until the final text finishes and can replay details', async ({ mount }) => {
  const component = await mount(Inspection)
  await component.getByRole('button', { name: '开始巡检' }).click()
  const progress = component.getByText('发现 2 台高负载实例，正在核对告警记录。')
  await expect(component.getByText('已检查 12 台实例。', { exact: false })).toBeVisible({ timeout: 15000 })
  await expect(progress).toBeVisible()
  await expect(component.getByRole('button', { name: '再次巡检' })).toBeEnabled()
  await expect(progress).toBeHidden()
  await expect(component.getByText('建议观察这两台实例的负载趋势。', { exact: false })).toBeVisible()
  await component.getByRole('button', { name: /3 次工具/ }).click()
  await expect(progress).toBeVisible()
})
