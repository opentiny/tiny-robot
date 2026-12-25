import { expect, test } from '@playwright/experimental-ct-vue'
import BubbleListMessages from './BubbleListMessages.fixture.vue'
import AskUserInvalidFixture from './AskUserInvalid.fixture.vue'
import AskUserFixture from './AskUser.fixture.vue'
import AskUserMultipleFixture from './AskUserMultiple.fixture.vue'
import AskUserReorder from './AskUserReorder.fixture.vue'
import AskUserRadioIsolationFixture from './AskUserRadioIsolation.fixture.vue'
import AskUserToolCallFixture from './AskUserToolCall.fixture.vue'
import AskUserKitFixture from './AskUserKit.fixture.vue'

test.describe('AskUser renderer', () => {
  test('focuses the custom answer input after selecting other', async ({ mount }) => {
    const component = await mount(AskUserFixture, { props: { withOther: true } })
    const bubble = component.getByTestId('ask-user-bubble')
    await bubble.getByRole('button', { name: '下一步' }).click()

    await bubble.getByText('其他', { exact: true }).click()

    await expect(bubble.getByRole('textbox')).toBeFocused()
  })

  test('renders AskUser directly from tool_calls when content is omitted', async ({ mount }) => {
    const component = await mount(AskUserToolCallFixture, { props: { toolCallStatus: 'awaiting-approval' } })
    const bubble = component.getByTestId('ask-user-tool-call-bubble')

    await expect(bubble.getByRole('heading', { name: '工具调用问题', exact: true })).toBeVisible()
    await expect(bubble.getByRole('radio', { name: '预发布' })).toBeVisible()
    await expect(bubble.getByRole('button', { name: '跳过' })).toHaveCount(0)
    await expect(bubble.getByRole('button', { name: '下一步' })).toHaveCount(0)
    await expect(bubble.getByRole('button', { name: '提交' })).toBeVisible()
    await bubble.getByText('生产', { exact: true }).click()
    await expect(bubble.getByRole('radio', { name: '生产' })).toBeChecked()
    await bubble.getByRole('button', { name: '提交' }).click()

    await expect(bubble.locator('[aria-label="提交结果"]')).toContainText('生产')
  })

  test('renders terminal Kit state for content already attached to the message', async ({ mount }) => {
    const component = await mount(AskUserToolCallFixture, {
      props: { toolCallStatus: 'cancelled', withResolvedAskUserContent: true },
    })
    const bubble = component.getByTestId('ask-user-tool-call-bubble')

    await expect(bubble.locator('[data-type="ask-user"]')).toHaveCount(1)
    await expect(bubble.getByRole('status')).toContainText('已取消本次信息收集')
    await expect(bubble.getByRole('button', { name: '提交' })).toHaveCount(0)
  })

  test('waits for a delayed Kit stream, then delivers submitted answers to the model', async ({ mount }) => {
    const component = await mount(AskUserKitFixture, { props: { delayToolPreparation: true } })
    const bubbles = component.getByTestId('ask-user-kit-bubbles')

    await expect(bubbles.locator('[data-type="ask-user"]')).toHaveCount(0)
    await expect(bubbles.locator('[data-type="tool-call"]')).toHaveCount(1)
    await component.getByTestId('finish-stream').click()

    await expect(bubbles.locator('[data-type="ask-user"]')).toHaveCount(1)
    await expect(bubbles.getByRole('textbox')).toBeDisabled()
    await expect(bubbles.getByRole('button', { name: '跳过', exact: true })).toHaveCount(0)
    await component.getByTestId('finish-preparation').click()

    await expect(component.getByTestId('request-state')).toHaveText('paused')
    await bubbles.getByRole('textbox').fill('Ada')
    await bubbles.getByRole('button', { name: '跳过', exact: true }).click()

    await expect(component.getByTestId('request-state')).toHaveText('completed')
    await expect(component.getByTestId('tool-result')).toHaveText(
      JSON.stringify({
        outcome: 'completed',
        answers: { name: { status: 'answered', value: 'Ada' }, notes: { status: 'skipped' } },
      }),
    )
    await expect(bubbles.locator('[aria-label="提交结果"]')).toContainText('Ada')
  })

  test('keeps a Kit call cancelled by the round limit read-only', async ({ mount }) => {
    const component = await mount(AskUserKitFixture, { props: { maxToolRounds: 0 } })
    const bubbles = component.getByTestId('ask-user-kit-bubbles')

    await expect(bubbles.locator('[data-type="ask-user"]')).toHaveCount(0)
    await expect(bubbles.locator('[data-type="tool-call"]')).toHaveCount(1)
    await component.getByTestId('finish-stream').click()

    await expect(component.getByTestId('request-state')).toHaveText('completed')
    await expect(bubbles.locator('[data-type="tool-call"]')).toContainText('已取消')
    await expect(bubbles.locator('[data-type="ask-user"]')).toHaveCount(0)
    await expect(bubbles.getByRole('textbox')).toHaveCount(0)
    await expect(bubbles.getByRole('button', { name: '提交' })).toHaveCount(0)
  })

  test('does not duplicate AskUser when content and an ask_user tool call coexist', async ({ mount }) => {
    const component = await mount(AskUserToolCallFixture, {
      props: { toolCallStatus: 'awaiting-approval', content: '请确认模型返回的发布环境。' },
    })
    const bubble = component.getByTestId('ask-user-tool-call-bubble')

    await expect(bubble).toContainText('请确认模型返回的发布环境。')
    await expect(bubble.locator('[data-type="ask-user"]')).toHaveCount(1)
  })

  test('renders each ask_user tool call once', async ({ mount }) => {
    const component = await mount(AskUserToolCallFixture, {
      props: { askUserCount: 2, toolCallStatus: 'awaiting-approval' },
    })
    const bubble = component.getByTestId('ask-user-tool-call-bubble')

    await expect(bubble.locator('[data-type="ask-user"]')).toHaveCount(2)
    await expect(bubble.getByRole('heading', { name: '工具调用问题', exact: true })).toBeVisible()
    await expect(bubble.getByRole('heading', { name: '工具调用问题 2' })).toBeVisible()
  })

  test('renders an ask_user tool call once in BubbleList', async ({ mount }) => {
    const component = await mount(AskUserToolCallFixture, {
      props: { inList: true, toolCallStatus: 'awaiting-approval', content: '请确认模型返回的发布环境。' },
    })
    const list = component.getByTestId('ask-user-tool-call-list')

    await expect(list).toContainText('请确认模型返回的发布环境。')
    await expect(list.locator('[data-type="ask-user"]')).toHaveCount(1)
  })

  test('forwards content attributes to AskUser rendered from a tool call', async ({ mount }) => {
    const component = await mount(AskUserToolCallFixture, {
      props: { toolCallStatus: 'awaiting-approval', withContentAttributes: true },
    })

    await expect(component.getByTestId('synthetic-ask-user')).toHaveAttribute('data-type', 'ask-user')
  })

  test('does not duplicate content attributes when AskUser and ordinary tools render together', async ({ mount }) => {
    const component = await mount(AskUserToolCallFixture, {
      props: { toolCallStatus: 'awaiting-approval', withContentAttributes: true, withOrdinaryTool: true },
    })
    const bubble = component.getByTestId('ask-user-tool-call-bubble')

    await expect(bubble.getByTestId('synthetic-ask-user')).toHaveCount(1)
    await expect(bubble.getByTestId('synthetic-ask-user')).toHaveAttribute('data-type', 'ask-user')
    await expect(bubble.locator('[data-type="tool-call"]')).toHaveCount(1)
  })

  test('keeps the original approval target after turning the first tool call into a question', async ({ mount }) => {
    const host = await mount(AskUserToolCallFixture, {
      props: {
        toolCallStatus: 'awaiting-approval',
        withOrdinaryTool: true,
        content: [
          { type: 'text', text: '请确认模型返回的发布环境。' },
          { type: 'text', text: '确认后继续。' },
        ],
      },
    })
    const bubble = host.getByTestId('ask-user-tool-call-bubble')
    await expect(bubble.locator('[data-type="text"]')).toHaveText(['请确认模型返回的发布环境。', '确认后继续。'])
    await expect(bubble.getByRole('heading', { name: '工具调用问题' })).toBeVisible()
    const tool = bubble.locator('[data-type="tool-call"]')
    await expect(tool).toContainText('send_email')
    await expect(tool.getByText(/team@example.com/)).toBeVisible()
    await tool.getByRole('button', { name: '允许' }).click()
    expect(JSON.parse(await host.getByTestId('tool-event').innerText())).toEqual({
      name: 'tool-call:resume',
      payload: { toolCallId: 'call-send-email-test' },
      messageIndex: 0,
      contentIndex: 0,
    })
  })

  test('shows malformed ask_user calls in the tool list', async ({ mount }) => {
    const component = await mount(AskUserToolCallFixture, { props: { malformedAskUser: true } })
    const bubble = component.getByTestId('ask-user-tool-call-bubble')

    await expect(bubble.locator('[data-type="ask-user"]')).toHaveCount(0)
    await expect(bubble.locator('[data-type="tool-call"]')).toHaveCount(1)
    await expect(bubble.locator('[data-type="tool-call"]').getByText('ask_user', { exact: true })).toBeVisible()
  })

  test('preserves an unsubmitted draft when equivalent state is replaced', async ({ mount }) => {
    const component = await mount(AskUserFixture)
    const bubble = component.getByTestId('ask-user-bubble')
    const textarea = bubble.getByRole('textbox')

    await textarea.fill('draft project')
    await component.getByTestId('replace-state').click()

    await expect(textarea).toHaveValue('draft project')
  })

  test('keeps a draft on title edits and restores the saved answer when the question changes', async ({ mount }) => {
    const props = (heading: string, question: string) => ({
      messages: [
        {
          role: 'assistant',
          id: 'trip',
          content: [{ type: 'ask_user', id: 'location', heading, questions: [{ id: 'city', question }] }],
          state: { askUser: { status: 'active', currentStep: 0, answers: { city: 'London' }, completedStepIds: [] } },
        },
      ],
    })
    const host = await mount(BubbleListMessages, { props: props('Trip', 'Destination?') })
    const field = host.getByRole('textbox')
    await expect(field).toHaveValue('London')
    await field.fill('Oslo')
    await host.update({ props: props('Return trip', 'Destination?') })
    await expect(host.getByRole('heading', { name: 'Return trip' })).toBeVisible()
    await expect(field).toHaveValue('Oslo')
    await host.update({ props: props('Return trip', 'Departure city?') })
    await expect(host.getByRole('heading', { name: 'Departure city?' })).toBeVisible()
    await expect(field).toHaveValue('London')
  })

  test('uses question summaries in progress while showing the full question below', async ({ mount }) => {
    const component = await mount(AskUserFixture)
    const bubble = component.getByTestId('ask-user-bubble')

    await expect(bubble.getByLabel('确认进度').getByTitle(/项目名称|技术选型/)).toHaveText(['项目名称', '技术选型'])
    await expect(bubble.getByRole('heading', { name: '请输入项目名称。' })).toBeVisible()

    await bubble.getByRole('button', { name: '下一步' }).click()
    await expect(bubble.getByRole('heading', { name: '请选择前端框架。' })).toBeVisible()
  })

  test('skip ends the interaction, preserves entered answers, and skips unanswered steps', async ({ mount }) => {
    const component = await mount(AskUserFixture)
    const bubble = component.getByTestId('ask-user-bubble')

    await expect(bubble.getByRole('heading', { name: '项目配置' })).toBeVisible()
    await bubble.getByRole('textbox').fill('OpenTiny')
    await bubble.getByRole('button', { name: '跳过' }).click()

    await expect(component.getByTestId('last-event')).toHaveText('ask-user:submit')
    await expect(bubble.locator('[aria-label="提交结果"]')).toContainText('请输入项目名称。：OpenTiny')
    await expect(bubble.locator('[aria-label="提交结果"]')).toContainText('请选择前端框架。：已跳过')
  })

  test('can submit unanswered steps after advancing', async ({ mount }) => {
    const component = await mount(AskUserFixture)
    const bubble = component.getByTestId('ask-user-bubble')

    await expect(bubble.getByRole('button', { name: '跳过' })).toBeVisible()
    await expect(bubble.getByRole('button', { name: '下一步' })).toBeVisible()
    await expect(bubble.getByRole('button', { name: '提交' })).toHaveCount(0)
    await bubble.getByRole('button', { name: '下一步' }).click()
    await expect(bubble.getByRole('button', { name: '下一步' })).toHaveCount(0)
    await expect(bubble.getByRole('button', { name: '提交' })).toBeVisible()
    await expect(bubble.getByRole('button', { name: '跳过' })).toBeVisible()
    await bubble.getByRole('button', { name: '提交' }).click()

    await expect(component.getByTestId('last-event')).toHaveText('ask-user:submit')
    await expect(bubble.locator('[aria-label="提交结果"]')).toContainText('请输入项目名称。：已跳过')
    await expect(bubble.locator('[aria-label="提交结果"]')).toContainText('请选择前端框架。：已跳过')
  })

  test('skip on the last step preserves its answer and submits the interaction', async ({ mount }) => {
    const component = await mount(AskUserFixture)
    const bubble = component.getByTestId('ask-user-bubble')

    await bubble.getByRole('button', { name: '下一步' }).click()
    await bubble.getByText('Vue', { exact: true }).click()
    await expect(bubble.getByRole('radio', { name: 'Vue' })).toBeChecked()
    await bubble.getByRole('button', { name: '跳过' }).click()

    await expect(component.getByTestId('last-event')).toHaveText('ask-user:submit')
    await expect(bubble.locator('[aria-label="提交结果"]')).toContainText('请输入项目名称。：已跳过')
    await expect(bubble.locator('[aria-label="提交结果"]')).toContainText('请选择前端框架。：Vue')
  })

  test('removes the back button while keeping progress navigation', async ({ mount }) => {
    const component = await mount(AskUserFixture)
    const bubble = component.getByTestId('ask-user-bubble')
    const textarea = bubble.getByRole('textbox')

    await textarea.fill('OpenTiny')
    await bubble.getByRole('button', { name: '下一步' }).click()

    await expect(bubble.getByRole('button', { name: '上一步' })).toHaveCount(0)
    await bubble.getByRole('button', { name: /项目名称/ }).click()
    await expect(bubble.getByRole('heading', { name: '项目配置' })).toBeVisible()
    await expect(textarea).toHaveValue('OpenTiny')
  })

  test('moves between questions with Enter and Space while preserving the draft', async ({ mount }) => {
    const host = await mount(AskUserFixture)
    const first = host.getByRole('button', { name: /项目名称/ })
    const second = host.getByRole('button', { name: /技术选型/ })
    const field = host.getByRole('textbox')
    await field.fill('Project draft')
    await second.press('Enter')
    await expect(second).toHaveAttribute('aria-current', 'step')
    await expect(host.getByRole('heading', { name: '请选择前端框架。' })).toBeVisible()
    await first.press('Space')
    await expect(first).toHaveAttribute('aria-current', 'step')
    await expect(field).toHaveValue('Project draft')
  })

  test('hides retry for non-retryable errors', async ({ mount }) => {
    const component = await mount(AskUserFixture, {
      props: {
        initialState: {
          askUser: {
            status: 'error',
            currentStep: 0,
            answers: {},
            completedStepIds: [],
            error: '请求已取消',
            retryable: false,
          },
        },
      },
    })

    await expect(component.getByRole('alert')).toContainText('请求已取消')
    await expect(component.getByRole('button', { name: '重试' })).toHaveCount(0)
  })

  test('blocks mouse navigation while an AskUser error is not retryable', async ({ mount }) => {
    const component = await mount(AskUserFixture, {
      props: {
        initialState: {
          askUser: {
            status: 'error',
            currentStep: 0,
            answers: {},
            completedStepIds: [],
            error: '终止错误',
            retryable: false,
          },
        },
      },
    })
    const bubble = component.getByTestId('ask-user-bubble')
    const nextStep = bubble.getByRole('button', { name: /技术选型/ })

    await expect(nextStep).toHaveAttribute('aria-disabled', 'true')
    await nextStep.click({ force: true })

    await expect(bubble.getByRole('heading', { name: '请输入项目名称。' })).toBeVisible()
    await expect(bubble.getByRole('alert')).toContainText('终止错误')
    await expect(bubble.getByRole('button', { name: '提交' })).toHaveCount(0)
    await expect(component.getByTestId('last-event')).toHaveText('')
  })

  test('blocks keyboard navigation while an AskUser error is not retryable', async ({ mount }) => {
    const component = await mount(AskUserFixture, {
      props: {
        initialState: {
          askUser: {
            status: 'error',
            currentStep: 0,
            answers: {},
            completedStepIds: [],
            error: '终止错误',
            retryable: false,
          },
        },
      },
    })
    const bubble = component.getByTestId('ask-user-bubble')
    const nextStep = bubble.getByRole('button', { name: /技术选型/ })

    await nextStep.focus()
    await nextStep.press('Enter')

    await expect(bubble.getByRole('heading', { name: '请输入项目名称。' })).toBeVisible()
    await expect(bubble.getByRole('alert')).toContainText('终止错误')
    await expect(component.getByTestId('last-event')).toHaveText('')
  })

  test('requires the retry action before navigating out of a retryable error', async ({ mount }) => {
    const component = await mount(AskUserFixture, {
      props: {
        initialState: {
          askUser: {
            status: 'error',
            currentStep: 0,
            answers: {},
            completedStepIds: [],
            error: '请重试',
            retryable: true,
          },
        },
      },
    })
    const bubble = component.getByTestId('ask-user-bubble')
    const nextStep = bubble.getByRole('button', { name: /技术选型/ })

    await nextStep.click({ force: true })
    await expect(bubble.getByRole('alert')).toContainText('请重试')
    await expect(component.getByTestId('last-event')).toHaveText('')

    await bubble.getByRole('button', { name: '重试', exact: true }).click()
    await expect(component.getByTestId('last-event')).toHaveText('ask-user:retry')
    await expect(bubble.getByRole('alert')).toHaveCount(0)
    await nextStep.click()
    await expect(bubble.getByRole('heading', { name: '请选择前端框架。' })).toBeVisible()
  })

  test('isolates state between multiple AskUser contents', async ({ mount }) => {
    const component = await mount(AskUserMultipleFixture)
    const askUsers = component.locator('[data-type="ask-user"]')

    await expect(askUsers).toHaveCount(2)
    await askUsers.nth(0).getByRole('button', { name: '提交' }).click()

    await expect(askUsers.nth(0).locator('[aria-label="提交结果"]')).toBeVisible()
    await expect(askUsers.nth(1).getByRole('heading', { name: '第二个问题' })).toBeVisible()
    await expect(askUsers.nth(1).getByRole('button', { name: '提交' })).toBeVisible()
  })

  test('assigns a legacy single state to only the first AskUser', async ({ mount }) => {
    const component = await mount(AskUserMultipleFixture, {
      props: {
        initialState: {
          askUser: {
            status: 'submitted',
            currentStep: 0,
            answers: { 'first-step': 'legacy answer' },
            completedStepIds: ['first-step'],
          },
        },
      },
    })
    const askUsers = component.locator('[data-type="ask-user"]')

    await expect(askUsers.nth(0).locator('[aria-label="提交结果"]')).toBeVisible()
    await expect(askUsers.nth(1).getByRole('button', { name: '提交' })).toBeVisible()
  })

  test('isolates state between AskUser contents resolved by contentResolver', async ({ mount }) => {
    const component = await mount(AskUserMultipleFixture, { props: { useResolver: true } })
    const askUsers = component.locator('[data-type="ask-user"]')

    await expect(askUsers).toHaveCount(2)
    await askUsers.nth(0).getByRole('button', { name: '提交' }).click()

    await expect(askUsers.nth(0).locator('[aria-label="提交结果"]')).toBeVisible()
    await expect(askUsers.nth(1).getByRole('heading', { name: '第二个问题' })).toBeVisible()
    await expect(askUsers.nth(1).getByRole('button', { name: '提交' })).toBeVisible()
  })

  test('isolates radio groups between AskUser renderer instances', async ({ mount }) => {
    const component = await mount(AskUserRadioIsolationFixture)
    const askUsers = component.locator('[data-type="ask-user"]')

    await askUsers.nth(0).getByText('Vue', { exact: true }).click()
    await askUsers.nth(1).getByText('React', { exact: true }).click()

    await expect(askUsers.nth(0).getByRole('radio', { name: 'Vue' })).toBeChecked()
    await expect(askUsers.nth(1).getByRole('radio', { name: 'React' })).toBeChecked()
  })

  test('falls back for invalid AskUser content', async ({ mount }) => {
    const component = await mount(AskUserInvalidFixture)

    await expect(component.getByTestId('fallback-content-renderer')).toBeVisible()
    await expect(component.locator('[data-type="ask-user"]')).toHaveCount(0)
  })

  test('falls back for AskUser content with malformed steps', async ({ mount }) => {
    const component = await mount(AskUserInvalidFixture, { props: { malformed: true } })

    await expect(component.getByTestId('fallback-content-renderer')).toBeVisible()
    await expect(component.locator('[data-type="ask-user"]')).toHaveCount(0)
  })

  test('falls back for AskUser content with malformed options', async ({ mount }) => {
    const component = await mount(AskUserInvalidFixture, { props: { malformedOptions: true } })

    await expect(component.getByTestId('fallback-content-renderer')).toBeVisible()
    await expect(component.locator('[data-type="ask-user"]')).toHaveCount(0)
  })

  test('falls back for AskUser content with duplicate normalized option labels', async ({ mount }) => {
    const component = await mount(AskUserInvalidFixture, { props: { duplicateOptionLabels: true } })

    await expect(component.getByTestId('fallback-content-renderer')).toBeVisible()
    await expect(component.locator('[data-type="ask-user"]')).toHaveCount(0)
  })

  test('falls back for AskUser content with a question id outside the Kit protocol', async ({ mount }) => {
    const component = await mount(AskUserInvalidFixture, { props: { unsafeQuestionId: true } })

    await expect(component.getByTestId('fallback-content-renderer')).toBeVisible()
    await expect(component.locator('[data-type="ask-user"]')).toHaveCount(0)
  })

  test('falls back for AskUser content with an empty step id', async ({ mount }) => {
    const component = await mount(AskUserInvalidFixture, { props: { emptyStepId: true } })

    await expect(component.getByTestId('fallback-content-renderer')).toBeVisible()
    await expect(component.locator('[data-type="ask-user"]')).toHaveCount(0)
  })

  test('falls back for AskUser content with duplicate step ids', async ({ mount }) => {
    const component = await mount(AskUserInvalidFixture, { props: { duplicateStepIds: true } })

    await expect(component.getByTestId('fallback-content-renderer')).toBeVisible()
    await expect(component.locator('[data-type="ask-user"]')).toHaveCount(0)
  })

  test('falls back for AskUser content with an empty content id', async ({ mount }) => {
    const component = await mount(AskUserInvalidFixture, { props: { emptyContentId: true } })

    await expect(component.getByTestId('fallback-content-renderer')).toBeVisible()
    await expect(component.locator('[data-type="ask-user"]')).toHaveCount(0)
  })

  test('falls back for AskUser contents with duplicate content ids', async ({ mount }) => {
    const component = await mount(AskUserInvalidFixture, { props: { duplicateContentIds: true } })

    await expect(component.getByTestId('fallback-content-renderer')).toHaveCount(2)
    await expect(component.locator('[data-type="ask-user"]')).toHaveCount(0)
  })

  test('falls back when a generated AskUser id collides with an explicit content id', async ({ mount }) => {
    const component = await mount(AskUserInvalidFixture, { props: { generatedIdCollision: true } })

    await expect(component.getByTestId('fallback-content-renderer')).toHaveCount(2)
    await expect(component.locator('[data-type="ask-user"]')).toHaveCount(0)
  })

  test('falls back for AskUser content without steps', async ({ mount }) => {
    const component = await mount(AskUserInvalidFixture, { props: { emptySteps: true } })

    await expect(component.getByTestId('fallback-content-renderer')).toBeVisible()
    await expect(component.locator('[data-type="ask-user"]')).toHaveCount(0)
  })
})

test.describe('AskUser message reordering', () => {
  test('does not transfer a local draft to an untouched question after reversing messages', async ({ mount }) => {
    const host = await mount(AskUserReorder, { props: { ids: 'shared' } })
    const cards = host.locator('[data-type="ask-user"]')
    await expect(cards.first().getByRole('heading', { name: 'North' })).toBeVisible()
    await cards.first().getByRole('textbox').fill('London')
    await host.getByRole('button', { name: 'Reverse trips' }).click()
    await expect(cards.first().getByRole('heading', { name: 'South' })).toBeVisible()
    await expect(cards.first().getByRole('textbox')).toHaveValue('')
    await expect(cards.filter({ hasText: 'North' }).getByRole('textbox')).toHaveValue('London')
  })

  for (const [ids, interactionId, separateGroups] of [
    ['shared', 'shared', false],
    ['shared', 'shared', true],
    ['distinct', 'question-South', false],
    ['generated', 'ask-user-South-0', false],
  ] as const) {
    const scope = separateGroups ? 'across groups' : 'within a group'
    test(`keeps drafts ${scope} with ${ids} interaction IDs`, async ({ mount }) => {
      const host = await mount(AskUserReorder, { props: { ids, separateGroups } })
      const cards = host.locator('[data-type="ask-user"]')
      const north = cards.filter({ hasText: 'North' })
      const south = cards.filter({ hasText: 'South' })
      await north.getByRole('textbox').fill('London')
      await south.getByRole('textbox').fill('Oslo')
      await host.getByRole('button', { name: 'Reverse trips' }).click()

      await expect(cards.first().getByRole('heading', { name: 'South' })).toBeVisible()
      await expect.soft(south.getByRole('textbox')).toHaveValue('Oslo')
      await expect.soft(north.getByRole('textbox')).toHaveValue('London')
      await south.getByRole('button', { name: '提交' }).click()
      expect(JSON.parse(await host.getByTestId('trip-event').innerText())).toMatchObject({
        name: 'ask-user:submit',
        messageIndex: 0,
        contentIndex: 0,
        payload: { interactionId, answers: { city: 'Oslo' } },
      })
      await expect(south.getByRole('region', { name: '提交结果' })).toContainText('Oslo')
    })
  }

  test('keeps the draft with a stable renderKey when a server ID replaces a temporary ID', async ({ mount }) => {
    const host = await mount(AskUserReorder, { props: { ids: 'shared', streamed: true } })
    const cards = host.locator('[data-type="ask-user"]')
    const north = cards.filter({ hasText: 'North' }).getByRole('textbox')
    const south = cards.filter({ hasText: 'South' })
    await north.fill('London')
    await south.getByRole('textbox').fill('Oslo')
    await host.getByRole('button', { name: 'Confirm trip ID' }).click()
    await expect(north).toHaveValue('London')
    await expect(south.getByRole('textbox')).toHaveValue('Oslo')
    await south.getByRole('button', { name: '提交' }).click()
    await expect(host.getByTestId('trip-id')).toHaveText('server-South')
    expect(JSON.parse(await host.getByTestId('trip-event').innerText())).toMatchObject({
      name: 'ask-user:submit',
      messageIndex: 1,
      contentIndex: 0,
      payload: { interactionId: 'shared', answers: { city: 'Oslo' } },
    })
    await expect(south.getByRole('region', { name: '提交结果' })).toContainText('Oslo')
    await expect(north).toHaveValue('London')
  })

  test('keeps the second draft when the group head is replaced', async ({ mount }) => {
    const host = await mount(AskUserReorder, { props: { ids: 'distinct' } })
    const south = host.locator('[data-type="ask-user"]').filter({ hasText: 'South' })
    await south.getByRole('textbox').fill('Oslo')
    await host.getByRole('button', { name: 'Replace first trip' }).click()

    await expect(host.getByText('West')).toBeVisible()
    await expect(south.getByRole('textbox')).toHaveValue('Oslo')
    await south.getByRole('button', { name: '提交' }).click()
    expect(JSON.parse(await host.getByTestId('trip-event').innerText())).toMatchObject({
      name: 'ask-user:submit',
      messageIndex: 1,
      payload: { interactionId: 'question-South', answers: { city: 'Oslo' } },
    })
  })

  test('keeps written-back answers and submits the next step at the new index', async ({ mount }) => {
    const host = await mount(AskUserReorder, { props: { ids: 'distinct', multiStep: true } })
    const north = host.locator('[data-type="ask-user"]').filter({ hasText: 'North' })
    await north.getByRole('textbox').fill('London')
    await north.getByRole('button', { name: '下一步' }).click()
    const south = host.locator('[data-type="ask-user"]').filter({ hasText: 'South' })
    await south.getByRole('textbox').fill('Oslo')
    await south.getByRole('button', { name: '下一步' }).click()
    await host.getByRole('button', { name: 'Reverse trips' }).click()
    await north.getByRole('textbox').fill('Monday')
    await north.getByRole('button', { name: '提交' }).click()
    expect(JSON.parse(await host.getByTestId('trip-event').innerText())).toMatchObject({
      name: 'ask-user:submit',
      messageIndex: 1,
      contentIndex: 0,
      payload: { interactionId: 'question-North', answers: { city: 'London', date: 'Monday' } },
    })
    await expect(north.getByRole('region', { name: '提交结果' })).toContainText('London')
    await south.getByRole('button', { name: /City/ }).click()
    await expect(south.getByRole('textbox')).toHaveValue('Oslo')
  })
})
