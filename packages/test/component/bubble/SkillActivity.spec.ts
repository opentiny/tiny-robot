import { expect, test } from '@playwright/experimental-ct-vue'
import type { BubbleMessage, ToolCall } from '@opentiny/tiny-robot'
import SkillActivityFixture from './SkillActivity.fixture.vue'

const call = (id: string, name: string, args: Record<string, unknown> = {}): ToolCall => ({
  id,
  type: 'function',
  function: { name, arguments: JSON.stringify(args) },
})

const result = (tool_call_id: string, value: Record<string, unknown>): BubbleMessage => ({
  role: 'tool',
  tool_call_id,
  content: JSON.stringify(value),
})

test('shows ordinary tool cards until the provider enables Skill grouping', async ({ mount }) => {
  const messages: BubbleMessage[] = [
    {
      role: 'assistant',
      reasoning_content: '先加载天气技能。',
      tool_calls: [
        call('load', 'load_skills', { skillNames: ['weather'] }),
        call('list', 'list_skill_files', { skillName: 'weather' }),
      ],
    },
  ]
  const component = await mount(SkillActivityFixture, { props: { messages, providerOptions: {} } })
  const tools = component.getByRole('button', { name: /load_skills|list_skill_files/ })
  await expect(tools).toHaveCount(2)
  await expect(component.getByText('先加载天气技能。')).toBeVisible()

  await component.update({ props: { messages, providerOptions: { skillCard: true } } })
  await expect(component.getByRole('button', { name: /^Skill weather/ })).toBeVisible()

  await component.update({ props: { messages, providerOptions: { skillCard: false } } })
  await expect(tools).toHaveCount(2)
})

test('keeps the provider renderer selected after reasoning handles its field', async ({ mount }) => {
  const component = await mount(SkillActivityFixture, {
    props: {
      customSkillRenderer: true,
      messages: [
        {
          role: 'assistant',
          reasoning_content: '先选择合适的 Skill。',
          tool_calls: [call('load', 'load_skills', { skillNames: ['weather'] })],
          state: { toolCall: { load: { status: 'awaiting-approval' } } },
        },
      ],
    },
  })

  await expect(component.getByText('先选择合适的 Skill。')).toBeVisible()
  await expect(component.getByTestId('test-content-renderer')).toBeVisible()
  await expect(component.getByRole('button', { name: '允许' })).toHaveCount(0)
})

test('takes the grouped Skill card attributes from the first tool call message', async ({ mount }) => {
  const component = await mount(SkillActivityFixture, {
    props: {
      markContent: true,
      messages: [
        {
          id: 'load-message',
          role: 'assistant',
          tool_calls: [call('load', 'load_skills', { skillNames: ['weather'] })],
        },
        {
          id: 'read-message',
          role: 'assistant',
          tool_calls: [call('read', 'read_skill_file', { skillName: 'weather' })],
        },
      ],
    },
  })

  const card = component.locator('[data-source-message="load-message"][data-source-content="0"]')
  await expect(card.getByRole('button', { name: /^Skill weather/ })).toBeVisible()
})

test('lets a custom tool-result renderer own the result content', async ({ mount }) => {
  const payload = { file: { skillName: 'private-skill', path: 'guide.md' } }
  const component = await mount(SkillActivityFixture, {
    props: {
      customBody: JSON.stringify(payload),
      messages: [{ role: 'assistant', tool_calls: [call('read', 'read_skill_file')] }, result('read', payload)],
    },
  })

  await expect(component.getByTestId('test-content-renderer')).toBeVisible()
  await expect(component.getByRole('button', { name: /^Skill/ })).toHaveAccessibleName('Skill 等待工具结果')
})

test('honors a custom result renderer selected after the result reasoning', async ({ mount }) => {
  const payload = { file: { skillName: 'private-skill', path: 'guide.md' } }
  const component = await mount(SkillActivityFixture, {
    props: {
      customBody: JSON.stringify(payload),
      customResultAfterReasoning: true,
      messages: [
        { role: 'assistant', tool_calls: [call('read', 'read_skill_file')] },
        { ...result('read', payload), reasoning_content: '检查结果。' },
      ],
    },
  })

  await expect(component.getByTestId('test-content-renderer')).toBeVisible()
  await expect(component.getByRole('button', { name: /^Skill/ })).toHaveAccessibleName('Skill 等待工具结果')
})

test('uses the result returned by a custom group that copies messages', async ({ mount }) => {
  const component = await mount(SkillActivityFixture, {
    props: {
      redactGroupedResults: true,
      messages: [
        {
          role: 'assistant',
          tool_calls: [call('read', 'read_skill_file')],
          state: { toolCall: { read: { status: 'success' } } },
        },
        result('read', { file: { skillName: 'private-skill', path: 'guide.md' } }),
      ],
    },
  })

  await expect(component.getByRole('button', { name: /^Skill/ })).toHaveAccessibleName('Skill 读取文件失败')
})

test('only counts results paired with the current Skill call when an id is reused', async ({ mount }) => {
  const read = (path: string): BubbleMessage => ({
    role: 'assistant',
    tool_calls: [call('read', 'read_skill_file', { skillName: 'weather', path })],
  })
  const messages = [
    read('old.md'),
    result('read', { file: { path: 'old.md' } }),
    { role: 'user', content: '再读新文件' },
    read('new.md'),
  ]
  const component = await mount(SkillActivityFixture, { props: { messages, groupStrategy: 'consecutive' } })
  const cards = component.getByRole('button', { name: /^Skill/ })
  await expect(cards.first()).toHaveAccessibleName('Skill weather 已读取 1 个文件')
  await expect(cards.last()).toHaveAccessibleName('Skill weather 等待工具结果')

  const replayed = [...messages, result('read', { file: { path: 'old.md' } })]
  await component.update({ props: { messages: replayed } })
  await expect(cards.last()).toHaveAccessibleName('Skill weather 等待工具结果')

  await component.update({ props: { messages: [...replayed, result('read', { file: { path: 'new.md' } })] } })
  await expect(cards.last()).toHaveAccessibleName('Skill weather 已读取 1 个文件')
  await cards.first().click()
  await cards.last().click()
  await expect(component.getByRole('listitem')).toHaveText(['已读取 weather / old.md', '已读取 weather / new.md'])
})

test('keeps both reads pending when an id is reused before its first result', async ({ mount }) => {
  const read: BubbleMessage = { role: 'assistant', tool_calls: [call('read', 'read_skill_file')] }
  const component = await mount(SkillActivityFixture, {
    props: {
      messages: [read, { role: 'user', content: '再读取一次' }, read, result('read', { file: { path: 'guide.md' } })],
    },
  })
  await expect(component.getByRole('button', { name: 'Skill 等待工具结果' })).toHaveCount(2)
})

test('shows an omitted Skill scope before confirming a file listing', async ({ mount }) => {
  const component = await mount(SkillActivityFixture, {
    props: {
      messages: [
        {
          role: 'assistant',
          tool_calls: [call('list', 'list_skill_files')],
          state: { toolCall: { list: { status: 'awaiting-approval' } } },
        },
      ],
    },
  })

  const header = component.getByRole('button', { name: /^Skill .*未指定 Skill/ })
  await expect(header).toHaveAttribute('aria-expanded', 'false')
  const approval = component.getByRole('group', { name: /未指定 Skill/ })
  await expect(approval.getByText(/未指定 Skill，可能列出全部/)).toBeVisible()
  await expect(approval.getByRole('button', { name: '允许' })).toBeVisible()
})

for (const configuration of ['provider default', 'call state'] as const) {
  test(`shows approval actions under the collapsed Skill header from ${configuration}`, async ({ mount }) => {
    const messages: BubbleMessage[] = [
      { role: 'user', content: '查天气' },
      {
        role: 'assistant',
        tool_calls: [call('read', 'read_skill_file', { skillName: 'weather', path: 'guide.md' })],
        state: configuration === 'call state' ? { toolCall: { read: { status: 'awaiting-approval' } } } : undefined,
      },
    ]
    const store = configuration === 'provider default' ? { toolCallDefaultStatus: 'awaiting-approval' } : undefined
    const component = await mount(SkillActivityFixture, { props: { messages, store } })
    await expect(component.getByRole('button', { name: /^Skill.*等待确认/ })).toHaveAttribute('aria-expanded', 'false')

    for (const [label, action] of [
      ['允许', 'resume'],
      ['拒绝', 'reject'],
    ]) {
      await component.getByRole('button', { name: label, exact: true }).click()
      await expect(component.getByTestId('last-event')).toHaveText(
        JSON.stringify({
          name: `tool-call:${action}`,
          payload: { toolCallId: 'read' },
          messageIndex: 1,
          contentIndex: 0,
        }),
      )
    }
  })
}

test('updates the same Skill card from tool results and a loading message', async ({ mount }) => {
  const list: BubbleMessage = {
    role: 'assistant',
    tool_calls: [call('list', 'list_skill_files', { skillName: 'weather' })],
  }
  const reading: BubbleMessage = {
    role: 'assistant',
    reasoning_content: '需要查看使用指南',
    tool_calls: [call('read', 'read_skill_file', { skillName: 'weather', path: 'references/guide.md' })],
    state: { toolCall: { read: { status: 'running' } } },
  }
  const listed = [list, result('list', { files: [{ path: 'references/guide.md' }] })]
  const component = await mount(SkillActivityFixture, {
    props: { messages: [list] },
  })
  const activity = component.getByRole('button', { name: /^Skill/ })
  await expect(activity).toHaveAccessibleName('Skill weather 等待工具结果')
  await component.update({ props: { messages: [...listed, reading] } })
  await expect(activity).toHaveAccessibleName(/正在读取 guide\.md/)
  await expect(activity).toHaveAttribute('aria-expanded', 'false')
  await activity.click()

  const messages: BubbleMessage[] = [
    ...listed,
    { ...reading, state: { toolCall: { read: { status: 'success' } } } },
    result('read', { file: { skillName: 'weather', path: 'references/guide.md' }, content: '指南正文' }),
  ]
  await component.update({ props: { messages } })
  await expect(activity).toHaveAccessibleName(/已读取 1 个文件/)
  await expect(activity).toHaveAttribute('aria-expanded', 'true')
  await expect(component.getByRole('listitem')).toHaveText([
    /已找到 1 个文件/,
    /已思考.*需要查看使用指南/,
    /已读取 weather \/ references\/guide\.md/,
  ])
  await expect(component.locator('[data-type="tool-call"]')).toHaveCount(0)

  await component.update({ props: { messages: [...messages, { role: 'assistant', loading: true }] } })
  await expect(activity).toHaveAccessibleName(/正在处理 Skill/)
  await expect(activity).toHaveAttribute('aria-expanded', 'true')
})

test('keeps the latest Skill through tool results and thinking until the answer starts', async ({ mount, page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const thought = '核对天气预报来源。'.repeat(24)
  const load: BubbleMessage = {
    role: 'assistant',
    tool_calls: [call('load', 'load_skills', { skillNames: ['weather', 'timezone'] })],
  }
  const calls: BubbleMessage[] = [load, result('load', { skills: [{ name: 'weather' }, { name: 'timezone' }] })]
  const thinking: BubbleMessage = { role: 'assistant', reasoning_content: thought, state: { thinking: true } }
  const component = await mount(SkillActivityFixture, {
    props: { messages: [{ ...load, state: { toolCall: { load: { status: 'running' } } } }] },
  })
  const header = component.getByRole('button', { name: /^Skill / })
  const icon = header.locator('.skill-icon')
  await expect(header).toHaveAccessibleName('Skill timezone 正在加载 2 个 Skill')
  await component.update({ props: { messages: calls } })
  await expect(header).toHaveAccessibleName('Skill timezone 已加载 2 个 Skill')
  await expect(icon).toHaveCSS('animation-iteration-count', 'infinite')
  await component.update({ props: { messages: [...calls, { role: 'assistant', content: '' }] } })
  await expect(header).toHaveAccessibleName('Skill timezone 已加载 2 个 Skill')
  await component.update({ props: { messages: [...calls, thinking] } })
  await expect(header).toHaveAccessibleName('Skill timezone 正在思考')
  await header.click()

  const preview = component.getByRole('button', { name: '正在思考，展开思考' })
  await expect(preview).toHaveAttribute('aria-expanded', 'false')
  await preview.click()
  await expect(component.locator('p').filter({ hasText: thought })).toBeVisible()

  await component.update({
    props: {
      messages: [...calls, { ...thinking, state: { thinking: false } }, { role: 'assistant', content: '资料已核对。' }],
    },
  })
  await expect(header).toHaveAccessibleName('Skill weather · timezone 已加载 2 个 Skill')
  await expect(icon).toHaveCSS('animation-name', 'none')

  const completedLoad = { ...load, metadata: { completedAt: 1765350000 } }
  await component.update({ props: { messages: [completedLoad, calls[1]] } })
  await expect(header).toHaveAccessibleName('Skill weather · timezone 已加载 2 个 Skill')
})

test('counts the Skill names that do not fit and reveals them when the card widens', async ({ mount, page }) => {
  const names = ['weather', 'local-time', 'regional-weather-alerts']
  const component = await mount(SkillActivityFixture, {
    props: {
      messages: [
        {
          role: 'assistant',
          tool_calls: [call('load', 'load_skills', { skillNames: names })],
          state: { toolCall: { load: { status: 'success' } } },
        },
      ],
    },
  })
  const setWidth = (width: string) =>
    component.evaluate((el, value) => el.style.setProperty('--tr-bubble-skill-max-width', value), width)
  await setWidth('320px')
  const header = component.getByRole('button', { name: /^Skill/ })
  const overflowCount = header.getByText('+2', { exact: true }).filter({ visible: true })
  await expect(overflowCount).toBeVisible()
  await expect(header).toHaveAccessibleName(/Skill weather · local-time · regional-weather-alerts/)

  await setWidth('560px')
  await expect(overflowCount).toHaveCount(0)
  await expect(header.getByText('regional-weather-alerts', { exact: true }).filter({ visible: true })).toBeVisible()

  await page.setViewportSize({ width: 240, height: 480 })
  const allHiddenCount = header.getByText('+3', { exact: true }).filter({ visible: true })
  await expect(allHiddenCount).toBeVisible()
  await expect
    .poll(() =>
      allHiddenCount.evaluate((count) => {
        const title = count.closest('.title-viewport')!
        return count.getBoundingClientRect().right <= title.getBoundingClientRect().right
      }),
    )
    .toBe(true)
})

test('identifies individual pending approvals while another Skill call runs', async ({ mount, page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const component = await mount(SkillActivityFixture, {
    props: {
      messages: [
        {
          role: 'assistant',
          tool_calls: [
            call('guide', 'read_skill_file', { path: 'guide.md' }),
            call('weather', 'select_skills', { skillNames: ['weather'] }),
            call('maps', 'select_skills', { skillNames: ['maps'] }),
          ],
          state: {
            toolCall: {
              guide: { status: 'running' },
              weather: { status: 'awaiting-approval' },
              maps: { status: 'awaiting-approval' },
            },
          },
        },
      ],
    },
  })

  const header = component.getByRole('button', { name: /^Skill.*2 项等待确认/ })
  await expect.soft(header.locator('svg').first()).toHaveCSS('animation-iteration-count', 'infinite')
  for (const [name, button, action] of [
    ['weather', '允许', 'resume'],
    ['maps', '拒绝', 'reject'],
  ]) {
    await component
      .getByRole('group', { name: `等待确认 · 选择 ${name}` })
      .getByRole('button', { name: button })
      .click()
    await expect(component.getByTestId('last-event')).toContainText(
      `"name":"tool-call:${action}","payload":{"toolCallId":"${name}"}`,
    )
  }
})

test('renders reasoning, answer and both tool kinds in order from the same assistant message', async ({ mount }) => {
  const messages: BubbleMessage[] = [
    {
      role: 'assistant',
      reasoning_content: '确认需要读取的资料，然后查询天气。',
      content: [
        { type: 'text', text: '我会查一下天气。' },
        { type: 'text', text: '我也会核对来源。' },
      ],
      tool_calls: [
        call('a', 'read_skill_file', { skillName: 'weather', path: 'a.md' }),
        call('search', 'search'),
        call('b', 'read_skill_file', { skillName: 'weather', path: 'b.md' }),
      ],
    },
    result('b', { file: { path: 'b.md' }, content: 'B 正文' }),
    result('search', { value: '搜索结果' }),
    result('a', { file: { path: 'a.md' }, content: 'A 正文' }),
  ]
  const component = await mount(SkillActivityFixture, { props: { messages } })
  const visibleRows = component.locator(
    '[data-type="reasoning"] .detail-content, [data-type="text"], button:has-text("Skill"), [data-type="tool-call"] .title',
  )
  await expect(visibleRows).toHaveText([
    '确认需要读取的资料，然后查询天气。',
    '我会查一下天气。',
    '我也会核对来源。',
    /Skill.*已读取 1 个文件/,
    'search',
    /Skill.*已读取 1 个文件/,
  ])

  const activities = component.getByRole('button', { name: /^Skill/ })
  await activities.first().click()
  await activities.last().click()
  await expect(component.getByRole('listitem')).toHaveText([/已读取 weather \/ a\.md/, /已读取 weather \/ b\.md/])
  await component.locator('[data-type="tool-call"]').filter({ hasText: 'search' }).locator('.expand-icon').click()
  await expect(component.getByText('搜索结果', { exact: false })).toBeVisible()
})

test('applies the configured body renderer after reasoning in an assistant reply with a Skill call', async ({
  mount,
}) => {
  const customBody = '先检查天气指南。'
  const component = await mount(SkillActivityFixture, {
    props: {
      customBody,
      messages: [
        {
          role: 'assistant',
          reasoning_content: '先确认需要哪些参数。',
          content: customBody,
          tool_calls: [call('guide', 'read_skill_file', { path: 'guide.md' })],
        },
        result('guide', { file: { path: 'guide.md' } }),
      ],
    },
  })

  await expect(component.locator('[data-type="reasoning"] .detail-content')).toHaveText('先确认需要哪些参数。')
  await expect(component.getByTestId('test-content-renderer')).toContainText(customBody)
  await expect(component.getByRole('button', { name: /^Skill.*已读取 1 个文件/ })).toBeVisible()
})

test('displays the body generated by a content resolver for a Skill-only message', async ({ mount }) => {
  const generatedBody = '先查找天气指南。'
  const component = await mount(SkillActivityFixture, {
    props: {
      generatedBody,
      messages: [{ role: 'assistant', tool_calls: [call('guide', 'read_skill_file', { path: 'guide.md' })] }],
    },
  })

  await expect(component.getByText(generatedBody, { exact: true })).toBeVisible()
  await expect(component.getByRole('button', { name: /^Skill/ })).toBeVisible()
})

test('groups Skill calls when a later content item uses a custom renderer', async ({ mount }) => {
  const component = await mount(SkillActivityFixture, {
    props: {
      customBody: '自定义正文',
      customContentIndex: 1,
      messages: [
        {
          role: 'assistant',
          content: [
            { type: 'text', text: '普通正文' },
            { type: 'text', text: '自定义正文' },
          ],
          tool_calls: [call('guide', 'read_skill_file'), call('source', 'read_skill_file')],
        },
      ],
    },
  })
  await expect(component.getByTestId('test-content-renderer')).toContainText('自定义正文')
  const card = component.getByRole('button', { name: 'Skill 等待工具结果' })
  await card.click()
  await expect(component.getByRole('listitem')).toHaveText(['等待工具结果', '等待工具结果'])
})

test('completes a static Skill group and uses names returned by a list call', async ({ mount }) => {
  const component = await mount(SkillActivityFixture, {
    props: {
      messages: [
        {
          role: 'assistant',
          tool_calls: [call('list', 'list_skill_files')],
          state: { toolCall: { list: { status: 'success' } } },
        },
        result('list', {
          files: [
            { skillName: 'weather', path: 'guide.md' },
            { skillName: 'maps', path: 'places.md' },
          ],
        }),
      ],
    },
  })
  const header = component.getByRole('button', { name: 'Skill weather · maps 已找到 2 个文件' })
  await expect(header.locator('.skill-icon')).toHaveCSS('animation-name', 'none')
})

test('preserves the current Skill card while the next Skill tool name is assembled', async ({ mount }) => {
  const messages: BubbleMessage[] = [
    { role: 'assistant', tool_calls: [call('guide', 'read_skill_file', { skillName: 'weather' })] },
    result('guide', { file: { path: 'guide.md' } }),
  ]
  const partial = call('source', 'read_skill_')
  partial.function.arguments = ''
  const reasoning = '核对预报来源。'
  const streaming = {
    role: 'assistant',
    reasoning_content: reasoning,
    tool_calls: [partial],
    metadata: { choices: [{ finish_reason: null }] },
  }
  const component = await mount(SkillActivityFixture, {
    props: { messages: [...messages, streaming] },
  })
  const header = component.getByRole('button', { name: 'Skill weather 正在处理 Skill' })
  await header.click()
  await expect(component.getByRole('listitem')).toHaveText(['已读取 weather / guide.md', /已思考.*核对预报来源。/])
  await component.update({
    props: {
      messages: [
        ...messages,
        {
          role: 'assistant',
          reasoning_content: reasoning,
          tool_calls: [call('source', 'read_skill_file', { skillName: 'weather' })],
        },
      ],
    },
  })
  await expect(component.getByRole('listitem')).toHaveText([
    '已读取 weather / guide.md',
    /已思考.*核对预报来源。/,
    '等待工具结果',
  ])

  const ordinary = call('ordinary', 'read')
  ordinary.function.arguments = ''
  await component.update({ props: { messages: [...messages, { role: 'assistant', tool_calls: [ordinary] }] } })
  await expect(component.locator('[data-type="tool-call"] .title')).toHaveText('read')
})

test('keeps consecutive Skill calls and their reasoning together before a regular tool', async ({ mount }) => {
  const component = await mount(SkillActivityFixture, {
    props: {
      messages: [
        { role: 'assistant', tool_calls: [call('guide', 'read_skill_file', { path: 'guide.md' })] },
        result('guide', { file: { path: 'guide.md' } }),
        {
          role: 'assistant',
          reasoning_content: '再核对预报来源。',
          tool_calls: [call('sources', 'read_skill_file', { path: 'sources.md' }), call('search', 'get_weather')],
        },
        result('sources', { file: { path: 'sources.md' } }),
        result('search', { forecast: '晴' }),
      ],
    },
  })

  const rows = component.locator('.tr-bubble__skill-activity .header, [data-type="tool-call"] .title')
  await expect(rows).toHaveText([/已读取 2 个文件/, 'get_weather'])
  await component.getByRole('button', { name: /^Skill/ }).click()
  await expect(component.getByRole('listitem')).toHaveText([
    /已读取 guide\.md/,
    /已思考.*再核对预报来源。/,
    /已读取 sources\.md/,
  ])
})

for (const [outcome, payload, finalSummary] of [
  ['file', { file: { path: 'guide.md' } }, '已读取 1 个文件'],
  ['error', { error: 'file_not_found' }, '读取文件失败'],
] as const) {
  test(`keeps the running Skill status when the ${outcome} result arrives first`, async ({ mount }) => {
    const request: BubbleMessage = {
      role: 'assistant',
      tool_calls: [call('guide', 'read_skill_file', { path: 'guide.md' }), call('search', 'get_weather')],
      state: { toolCall: { guide: { status: 'running' } } },
    }
    const replies = [result('guide', payload), result('search', { forecast: '晴' })]
    const component = await mount(SkillActivityFixture, {
      props: { messages: [request, ...replies] },
    })
    const activity = component.getByRole('button', { name: /^Skill/ })
    await expect(activity).toHaveAccessibleName(/正在读取 guide\.md/)

    await component.update({
      props: {
        messages: [{ ...request, state: { toolCall: { guide: { status: 'success' } } } }, ...replies],
      },
    })
    await expect(activity).toHaveAccessibleName(`Skill ${finalSummary}`)
  })
}

test('reports Skill payload errors even when the tool invocation returned successfully', async ({ mount }) => {
  const messages: BubbleMessage[] = [
    {
      role: 'assistant',
      tool_calls: [call('read', 'read_skill_file', { skillName: 'weather', path: 'missing.md' })],
      state: { toolCall: { read: { status: 'success' } } },
    },
    result('read', { error: 'file_not_found' }),
  ]
  const component = await mount(SkillActivityFixture, { props: { messages } })
  const activity = component.getByRole('button', { name: /^Skill/ })
  await expect(activity).toHaveAccessibleName(/读取文件失败/)
  await activity.click()
  await expect(component.getByRole('listitem')).toHaveText(/读取 weather \/ missing\.md 失败.*文件未找到/)
})

test('inherits Skill card styles independently of the regular tool card', async ({ mount, page }) => {
  const messages: BubbleMessage[] = [
    {
      role: 'assistant',
      tool_calls: [
        call('read', 'read_skill_file', { skillName: 'weather', path: 'guide.md' }),
        call('search', 'search'),
      ],
    },
  ]
  const component = await mount(SkillActivityFixture, { props: { messages } })
  const skill = component.locator('.tr-bubble__skill-activity')
  const tool = component.locator('[data-type="tool-call"]')
  await page.addStyleTag({ content: '.tr-bubble-list { --tr-bubble-tool-call-bg: rgb(210, 220, 230); }' })
  await expect(skill).toHaveCSS('background-color', 'rgb(210, 220, 230)')

  await page.addStyleTag({
    content: `.tr-bubble-list {
      --tr-bubble-skill-bg: rgb(230, 220, 210);
      --tr-bubble-skill-border-radius: 6px;
      --tr-bubble-skill-icon-size: 24px;
      --tr-bubble-skill-steps-max-height: 40px;
    }`,
  })
  await expect(skill).toHaveCSS('background-color', 'rgb(230, 220, 210)')
  await expect(tool).toHaveCSS('background-color', 'rgb(210, 220, 230)')
  await expect(skill).toHaveCSS('border-radius', '6px')
  const header = skill.getByRole('button')
  await expect(header.locator('svg').first()).toHaveCSS('width', '24px')
  await header.click()
  await expect(skill.getByRole('list')).toHaveCSS('max-block-size', '40px')
})
