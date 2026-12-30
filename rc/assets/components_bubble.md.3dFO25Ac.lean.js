const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/chunks/ask-user-options.Cq14rA-m.js","assets/chunks/theme.EBbKbZp3.js","assets/chunks/framework.V2e55FFV.js","assets/chunks/ask-user-kit.BpcA7Nnz.js","assets/chunks/index.Endd3iuo.js","assets/chunks/ask-user-text-confirm.yfvjlDq6.js","assets/chunks/ask-user-multiple.efW_0uNo.js","assets/chunks/ask-user-choice.pLBIyICh.js","assets/chunks/tool-approval.CRi6pmoP.js","assets/chunks/state-change.DnYRFM63.js","assets/chunks/custom-renderer.DX7IoIh1.js","assets/chunks/custom-composite-renderer._rb-w3xT.js","assets/chunks/tools.Cc43P1e6.js","assets/chunks/reasoning.CFwpSFDr.js","assets/chunks/error.D2J1Dg6E.js","assets/chunks/provider-attributes.Bx4twm3M.js","assets/chunks/provider-renderer.4wJ3lzKc.js","assets/chunks/list-auto-scroll.t9zJl24m.js","assets/chunks/list-hidden.DQDNyqrX.js","assets/chunks/list-array-content.XoCOtKqS.js","assets/chunks/list-custom-group.DvTb_KT5.js","assets/chunks/list-consecutive.CLMN8oGQ.js","assets/chunks/list.CRogWSsD.js","assets/chunks/schema-render.DlNCfjAx.js","assets/chunks/slots.COichm2n.js","assets/chunks/content-resolver.BIEYcRVy.js","assets/chunks/content-render-mode.D7UOyoAj.js","assets/chunks/image.D0ucH0Jt.js","assets/chunks/markdown.DWhffM9M.js","assets/chunks/streaming.OWpJWp1Q.js","assets/chunks/loading.CkQHdjkn.js","assets/chunks/shape.Drh8FHsn.js","assets/chunks/avatar-and-placement.CjZoVl2l.js","assets/chunks/basic.CShhcrBK.js"])))=>i.map(i=>d[i]);
import{aD as d,bQ as r,aZ as Y,aL as Q,v as H,H as y,bL as p,bB as c,J as t,bk as s,bJ as i,G as h,w as l,I as g,b7 as u,aU as $}from"./chunks/framework.V2e55FFV.js";import{L as k,N as b}from"./chunks/index.D4H-2xaJ.js";const K=`<script setup lang="ts">
import { ref } from 'vue'
import { TrAskUserOptions } from '@opentiny/tiny-robot'

const actions = [
  { value: 'allow-once', label: '允许本次执行', description: '仅允许执行当前脚本' },
  { value: 'reject', label: '拒绝执行' },
]
const decision = ref('')
<\/script>

<template>
  <tr-ask-user-options heading="是否允许执行此脚本？" mode="action" :options="actions" @select="decision = $event">
    <template #context><code>generate_report</code></template>
  </tr-ask-user-options>
  <p v-if="decision" role="status">
    收到的操作值为 <code>{{ decision }}</code>
  </p>
</template>
`,ee=`<template>
  <div class="ask-user-kit-demo">
    <div class="ask-user-kit-demo__controls">
      <TinyButton :disabled="!canStartTurn" @click="startTurn">
        {{ canStartTurn ? (requestState === 'completed' ? '再次发起 AskUser' : '发起 AskUser') : '等待回答中' }}
      </TinyButton>
      <span class="ask-user-kit-demo__status" role="status" aria-live="polite">{{ statusText }}</span>
    </div>

    <p v-if="errorMessage" class="ask-user-kit-demo__error" role="alert">{{ errorMessage }}</p>

    <div class="ask-user-kit-demo__messages">
      <TrBubbleList
        :messages="messages"
        :auto-scroll="true"
        @state-change="askUserRuntime.handleStateChange"
        @bubble-event="askUserRuntime.handleBubbleEvent"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { TrBubbleList } from '@opentiny/tiny-robot'
import { TinyButton } from '@opentiny/vue'
import { onMounted } from 'vue'
import { useAskUserKitDemo } from './ask-user-kit'

const { askUserRuntime, canStartTurn, errorMessage, messages, requestState, startTurn, statusText } =
  useAskUserKitDemo()

onMounted(() => {
  void startTurn()
})
<\/script>

<style scoped>
.ask-user-kit-demo {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.ask-user-kit-demo__controls {
  display: flex;
  align-items: center;
  gap: 12px;
}

.ask-user-kit-demo__status {
  color: #666;
  font-size: 13px;
}

.ask-user-kit-demo__error {
  margin: 0;
  color: #c00;
}

.ask-user-kit-demo__messages {
  height: clamp(320px, 65vh, 520px);
  overflow: hidden;
  border: 1px solid #d9d9d9;
  border-radius: 6px;
}

.ask-user-kit-demo__messages :deep(.tr-bubble-list) {
  height: 100%;
}
</style>
`,te=`<template>
  <div class="ask-user-demo">
    <div class="ask-user-demo__controls">
      <TinyButton size="small" :reset-time="0" :disabled="!canRelaunch" @click="relaunchInteraction">
        再次发起
      </TinyButton>
    </div>
    <TrBubble v-bind="message" @state-change="handleStateChange" />
  </div>
</template>

<script setup lang="ts">
import { TrBubble, type AskUserContent, type AskUserState, type BubbleMessage } from '@opentiny/tiny-robot'
import { TinyButton } from '@opentiny/vue'
import { computed, reactive } from 'vue'

const message = reactive<
  BubbleMessage<
    AskUserContent[],
    { askUser?: AskUserState; toolCall?: Record<string, { status: 'awaiting-approval' }> }
  >
>({
  role: 'assistant',
  tool_calls: [
    {
      id: 'call-release-follow-up',
      type: 'function',
      function: {
        name: 'ask_user',
        arguments: JSON.stringify({
          heading: '发布说明与后续安排',
          questions: [
            {
              id: 'summary',
              summary: '变更目的',
              question: '请简要说明本次变更的目的。',
            },
            {
              id: 'sendInspectionSummary',
              summary: '巡检摘要',
              question: '发布后是否需要收到巡检摘要？',
              options: [{ label: '需要' }, { label: '不需要' }],
              multiSelect: false,
              allowCustom: false,
            },
          ],
        }),
      },
    },
  ],
  state: { toolCall: { 'call-release-follow-up': { status: 'awaiting-approval' } } },
})

const handleStateChange = (payload: { key: string; value: unknown }) => {
  message.state = { ...message.state, [payload.key]: payload.value }
}

const canRelaunch = computed(() => message.state?.askUser?.status === 'submitted')
let interactionSequence = 1

const relaunchInteraction = () => {
  const toolCall = message.tool_calls?.[0]
  if (!toolCall) return

  toolCall.id = \`call-release-follow-up-\${++interactionSequence}\`
  message.state = { toolCall: { [toolCall.id]: { status: 'awaiting-approval' } } }
}
<\/script>

<style scoped>
.ask-user-demo__controls {
  display: flex;
  justify-content: flex-start;
  margin-bottom: 8px;
}
</style>
`,se=`<template>
  <div class="ask-user-demo">
    <div class="ask-user-demo__controls">
      <TinyButton size="small" :reset-time="0" :disabled="!canRelaunch" @click="relaunchInteraction">
        再次发起
      </TinyButton>
    </div>
    <TrBubble v-bind="message" @state-change="handleStateChange" />
  </div>
</template>

<script setup lang="ts">
import { TrBubble, type AskUserContent, type AskUserState, type BubbleMessage } from '@opentiny/tiny-robot'
import { TinyButton } from '@opentiny/vue'
import { computed, reactive } from 'vue'

const message = reactive<
  BubbleMessage<
    AskUserContent[],
    { askUser?: AskUserState; toolCall?: Record<string, { status: 'awaiting-approval' }> }
  >
>({
  role: 'assistant',
  tool_calls: [
    {
      id: 'call-release-services',
      type: 'function',
      function: {
        name: 'ask_user',
        arguments: JSON.stringify({
          heading: '多选题',
          questions: [
            {
              id: 'services',
              question: '本次发布涉及哪些服务？',
              options: [{ label: '订单服务' }, { label: '库存服务' }, { label: '支付服务' }],
              multiSelect: true,
              allowCustom: false,
            },
          ],
        }),
      },
    },
  ],
  state: { toolCall: { 'call-release-services': { status: 'awaiting-approval' } } },
})

const handleStateChange = (payload: { key: string; value: unknown }) => {
  message.state = { ...message.state, [payload.key]: payload.value }
}

const canRelaunch = computed(() => message.state?.askUser?.status === 'submitted')
let interactionSequence = 1

const relaunchInteraction = () => {
  const toolCall = message.tool_calls?.[0]
  if (!toolCall) return

  toolCall.id = \`call-release-services-\${++interactionSequence}\`
  message.state = { toolCall: { [toolCall.id]: { status: 'awaiting-approval' } } }
}
<\/script>

<style scoped>
.ask-user-demo__controls {
  display: flex;
  justify-content: flex-start;
  margin-bottom: 8px;
}
</style>
`,ne=`<template>
  <div class="ask-user-demo">
    <div class="ask-user-demo__controls">
      <TinyButton size="small" :reset-time="0" :disabled="!canRelaunch" @click="relaunchInteraction">
        再次发起
      </TinyButton>
    </div>
    <TrBubble v-bind="message" @state-change="handleStateChange" />
  </div>
</template>

<script setup lang="ts">
import { TrBubble, type AskUserContent, type AskUserState, type BubbleMessage } from '@opentiny/tiny-robot'
import { TinyButton } from '@opentiny/vue'
import { computed, reactive } from 'vue'

const message = reactive<
  BubbleMessage<
    AskUserContent[],
    { askUser?: AskUserState; toolCall?: Record<string, { status: 'awaiting-approval' }> }
  >
>({
  role: 'assistant',
  tool_calls: [
    {
      id: 'call-release-environment',
      type: 'function',
      function: {
        name: 'ask_user',
        arguments: JSON.stringify({
          heading: '选择或自定义发布环境',
          questions: [
            {
              id: 'environment',
              question: '请选择发布环境；如果候选项不合适，也可以输入其他环境。',
              options: [
                { label: '预发布环境', description: '先完成验证' },
                { label: '生产环境', description: '直接影响线上用户' },
              ],
              multiSelect: false,
              allowCustom: true,
            },
          ],
        }),
      },
    },
  ],
  state: { toolCall: { 'call-release-environment': { status: 'awaiting-approval' } } },
})

const handleStateChange = (payload: { key: string; value: unknown }) => {
  message.state = { ...message.state, [payload.key]: payload.value }
}

const canRelaunch = computed(() => message.state?.askUser?.status === 'submitted')
let interactionSequence = 1

const relaunchInteraction = () => {
  const toolCall = message.tool_calls?.[0]
  if (!toolCall) return

  toolCall.id = \`call-release-environment-\${++interactionSequence}\`
  message.state = { toolCall: { [toolCall.id]: { status: 'awaiting-approval' } } }
}
<\/script>

<style scoped>
.ask-user-demo__controls {
  display: flex;
  justify-content: flex-start;
  margin-bottom: 8px;
}
</style>
`,ae=`<template>
  <div class="tool-approval-demo">
    <div class="tool-approval-demo__controls">
      <tiny-button class="tool-approval-demo__start-button" :disabled="!canStartTurn" @click="startApproval">
        {{
          canStartTurn ? (requestState === 'completed' ? '再次发起审批' : '发起审批') : isPaused ? '等待审批' : '处理中'
        }}
      </tiny-button>
      <span class="tool-approval-demo__status" role="status" aria-live="polite">{{ statusText }}</span>
    </div>
    <p v-if="errorMessage" class="tool-approval-demo__error" role="alert">{{ errorMessage }}</p>
    <div class="tool-approval-demo__messages">
      <tr-bubble-list :messages="messages" :auto-scroll="true" @bubble-event="handleBubbleEvent"></tr-bubble-list>
    </div>
  </div>
</template>

<script setup lang="ts">
import { TrBubbleList } from '@opentiny/tiny-robot'
import { TinyButton } from '@opentiny/vue'
import type { BubbleEvent } from '@opentiny/tiny-robot'
import { TOOL_REJECT_COMMAND, TOOL_RESUME_COMMAND, toolPlugin, useMessage } from '@opentiny/tiny-robot-kit'
import type { ChatCompletion, MessageRequestBody, Tool } from '@opentiny/tiny-robot-kit'
import { computed, onMounted, ref } from 'vue'

let approvalRun = 0
let responseSequence = 0

const createCompletion = (
  message: NonNullable<ChatCompletion['choices'][number]['message']>,
  finishReason: 'stop' | 'tool_calls',
): ChatCompletion => ({
  id: \`tool-approval-response-\${++responseSequence}\`,
  object: 'chat.completion',
  created: responseSequence,
  model: 'mock',
  system_fingerprint: null,
  choices: [
    {
      index: 0,
      message,
      delta: undefined,
      finish_reason: finishReason,
      logprobs: null,
    },
  ],
})

const responseProvider = async (requestBody: MessageRequestBody, abortSignal: AbortSignal): Promise<ChatCompletion> => {
  await new Promise((resolve) => setTimeout(resolve, 400))

  if (abortSignal.aborted) {
    throw new DOMException('The request was aborted.', 'AbortError')
  }

  const latestMessage = requestBody.messages.at(-1)
  if (latestMessage?.role === 'tool') {
    const wasRejected = latestMessage.content === '工具调用已拒绝。'
    return createCompletion(
      {
        role: 'assistant',
        content: wasRejected ? '你已拒绝发送邮件，邮件未发送。' : '邮件工具已执行，审批流程完成。',
      },
      'stop',
    )
  }

  return createCompletion(
    {
      role: 'assistant',
      content: '',
      tool_calls: [
        {
          id: \`call-tool-approval-\${++approvalRun}\`,
          index: 0,
          type: 'function',
          function: {
            name: 'send_email',
            arguments: JSON.stringify({
              to: 'team@example.com',
              subject: '周报',
              body: '本周工作进展请查收。',
            }),
          },
        },
      ],
    },
    'tool_calls',
  )
}

const getTools = async (): Promise<Tool[]> => [
  {
    type: 'function',
    function: {
      name: 'send_email',
      description: '发送邮件，需要用户确认。',
      parameters: {
        type: 'object',
        properties: {
          to: { type: 'string' },
          subject: { type: 'string' },
          body: { type: 'string' },
        },
        required: ['to', 'subject', 'body'],
      },
    },
  },
]

const message = useMessage({
  initialMessages: [
    {
      role: 'assistant',
      content: '示例会自动发起一次邮件工具调用，请在工具卡片中选择是否执行。',
    },
  ],
  responseProvider,
  plugins: [
    toolPlugin({
      getTools,
      callTool: async () => '邮件已发送。',
      shouldPauseToolCall: (toolCall) => toolCall.function.name === 'send_email',
      toolCallAwaitingApprovalContent: '发送邮件前需要确认。',
      toolCallFailedContent: '工具调用已拒绝。',
      persistPausedTurn: false,
    }),
  ],
})

const { messages, sendMessage } = message
const { canStartTurn, isPaused, requestState } = message
const errorMessage = ref('')

const statusText = computed(() => {
  if (errorMessage.value || requestState.value === 'error') {
    return '演示失败，可重新发起'
  }

  if (isPaused.value || requestState.value === 'paused') {
    return '等待你选择允许或拒绝'
  }

  if (requestState.value === 'processing') {
    return '正在处理工具调用'
  }

  if (requestState.value === 'completed') {
    return '审批流程完成，可再次发起'
  }

  return '准备发起审批'
})

const getErrorMessage = (error: unknown) => (error instanceof Error ? error.message : String(error))

const startApproval = async () => {
  if (!canStartTurn.value) {
    return
  }

  errorMessage.value = ''

  try {
    await sendMessage('请发送本周邮件')
  } catch (error) {
    errorMessage.value = \`演示失败：\${getErrorMessage(error)}\`
  }
}

const handleBubbleEvent = async (event: BubbleEvent) => {
  if (event.name !== 'tool-call:resume' && event.name !== 'tool-call:reject') {
    return
  }

  const payload = event.payload
  if (!payload || typeof payload !== 'object' || !('toolCallId' in payload)) {
    return
  }

  const { toolCallId } = payload as { toolCallId?: unknown }
  if (typeof toolCallId !== 'string' || !toolCallId) {
    return
  }

  const command = event.name === 'tool-call:resume' ? TOOL_RESUME_COMMAND : TOOL_REJECT_COMMAND
  try {
    errorMessage.value = ''
    await message.dispatchCommand(command, { toolCallId })
  } catch (error) {
    errorMessage.value = \`审批处理失败：\${getErrorMessage(error)}\`
  }
}

onMounted(() => {
  void startApproval()
})
<\/script>

<style scoped>
.tool-approval-demo {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.tool-approval-demo__controls {
  align-items: center;
  display: flex;
  gap: 12px;
}

.tool-approval-demo__status {
  color: #666;
  font-size: 13px;
}

.tool-approval-demo__error {
  color: #c00;
  margin: -8px 0 0;
}

.tool-approval-demo__messages {
  border: 1px solid #d9d9d9;
  border-radius: 6px;
  height: clamp(260px, 60vh, 420px);
  overflow: hidden;
}

.tool-approval-demo__messages :deep(.tr-bubble-list) {
  height: 100%;
}
</style>
`,ie=`<template>
  <tr-bubble-provider :content-renderer-matches="contentRendererMatches">
    <div style="display: flex; flex-direction: column; gap: 16px">
      <tr-bubble
        :content="messageContent"
        :avatar="aiAvatar"
        :state="messageState"
        @bubble-event="handleBubbleEvent"
        @state-change="handleStateChange"
      ></tr-bubble>

      <div style="font-size: 12px; color: #666">
        <div style="display: flex; align-items: center; gap: 8px">
          <span>外部收到的事件：</span>
          <button type="button" style="padding: 2px 8px; font-size: 12px" @click="resetEventLogs">重置日志</button>
        </div>
        <pre style="margin: 8px 0 0; padding: 8px; background: #f5f5f5; border-radius: 6px">{{ bubbleEventLog }}</pre>
        <pre style="margin: 8px 0 0; padding: 8px; background: #f5f5f5; border-radius: 6px">{{ stateChangeLog }}</pre>
      </div>
    </div>
  </tr-bubble-provider>
</template>

<script setup lang="ts">
import {
  BubbleRendererMatchPriority,
  type BubbleEvent,
  type BubbleContentRendererMatch,
  type BubbleContentRendererProps,
  TrBubble,
  TrBubbleProvider,
  useBubbleEventFn,
  useBubbleStateChangeFn,
  useMessageContent,
} from '@opentiny/tiny-robot'
import { IconAi } from '@opentiny/tiny-robot-svgs'
import { computed, defineComponent, h, markRaw, ref } from 'vue'

const aiAvatar = h(IconAi, { style: { fontSize: '32px' } })

const messageContent = [{ type: 'state-demo', text: '这条消息的状态由自定义 renderer 修改。' }]
const messageState = ref<Record<string, unknown>>({
  expanded: false,
  liked: false,
})
const bubbleEventLog = ref('bubble-event 尚未触发')
const stateChangeLog = ref('state-change 尚未触发')

const StateDemoRenderer = defineComponent({
  props: {
    message: {
      type: Object,
      required: true,
    },
    contentIndex: Number,
  },
  setup(props: BubbleContentRendererProps) {
    const { content } = useMessageContent(props)
    const emitBubbleEvent = useBubbleEventFn()
    const handleStateChange = useBubbleStateChangeFn()

    const expanded = computed(() => Boolean(props.message.state?.expanded))
    const liked = computed(() => Boolean(props.message.state?.liked))

    const toggleExpanded = () => {
      handleStateChange('expanded', !expanded.value)
    }

    const toggleLiked = () => {
      handleStateChange('liked', !liked.value)
    }

    const sendCustomEvent = () => {
      emitBubbleEvent({
        name: 'demo:apply-to-input',
        payload: {
          text: content.value?.text || '',
        },
      })
    }

    const button = (text: string, onClick: () => void) => h('button', { type: 'button', onClick }, text)

    return () => {
      const detailText = liked.value ? '详情已展开，当前已点赞。' : '详情已展开，当前未点赞。'

      return h('div', { style: 'display: flex; flex-direction: column; gap: 8px' }, [
        h('div', content.value?.text || ''),
        h('div', { style: 'display: flex; gap: 8px' }, [
          button(expanded.value ? '收起详情' : '展开详情', toggleExpanded),
          button(liked.value ? '取消点赞' : '点赞', toggleLiked),
          button('发送普通事件', sendCustomEvent),
        ]),
        expanded.value
          ? h(
              'div',
              { style: 'padding: 8px; background: #f5f5f5; border-radius: 6px; color: #666; font-size: 12px' },
              detailText,
            )
          : null,
      ])
    }
  },
})

const contentRendererMatches: BubbleContentRendererMatch[] = [
  {
    find: (_message, content) => content.type === 'state-demo',
    renderer: markRaw(StateDemoRenderer),
    priority: BubbleRendererMatchPriority.CONTENT,
  },
]

const handleStateChange = (payload: { key: string; value: unknown; contentIndex: number }) => {
  messageState.value[payload.key] = payload.value
  stateChangeLog.value = \`state-change\\n\${JSON.stringify(payload, null, 2)}\`
}

const handleBubbleEvent = (payload: BubbleEvent & { messageIndex: number; contentIndex: number }) => {
  bubbleEventLog.value = \`bubble-event\\n\${JSON.stringify(payload, null, 2)}\`
}

const resetEventLogs = () => {
  bubbleEventLog.value = 'bubble-event 尚未触发'
  stateChangeLog.value = 'state-change 尚未触发'
}
<\/script>
`,le=`<template>
  <div style="display: flex; flex-direction: column; gap: 16px">
    <tr-bubble :content="codeMessage" :avatar="aiAvatar" :fallback-content-renderer="CodeBlockRenderer"></tr-bubble>
    <tr-bubble :content="normalMessage" :avatar="aiAvatar"></tr-bubble>
  </div>
</template>

<script setup lang="ts">
import { TrBubble, useMessageContent } from '@opentiny/tiny-robot'
import type { BubbleContentRendererProps } from '@opentiny/tiny-robot'
import { IconAi } from '@opentiny/tiny-robot-svgs'
import { defineComponent, h } from 'vue'

const aiAvatar = h(IconAi, { style: { fontSize: '32px' } })

// 定义代码消息类型
interface CodeMessage {
  type: 'code'
  language: string
  code: string
}

const codeMessage: CodeMessage[] = [
  {
    type: 'code',
    language: 'javascript',
    code: \`function hello() {
  console.log('Hello, World!')
}\`,
  },
]

const normalMessage = '这是一条普通消息'

// 自定义代码块渲染器
const CodeBlockRenderer = defineComponent({
  props: {
    message: {
      type: Object,
      required: true,
    },
    contentIndex: Number,
  },
  setup(props: BubbleContentRendererProps) {
    // 使用 useMessageContent 来正确处理数组内容和 contentIndex
    const { content: contentItem } = useMessageContent(props)

    return () => {
      const content = contentItem.value as unknown as CodeMessage

      if (!content || content.type !== 'code') {
        return h('div', '无效的代码内容')
      }

      return h('div', { class: 'code-block-wrapper' }, [
        h(
          'div',
          {
            class: 'code-block-header',
            style: {
              padding: '8px 12px',
              background: '#2d2d2d',
              color: '#fff',
              fontSize: '12px',
              borderTopLeftRadius: '6px',
              borderTopRightRadius: '6px',
            },
          },
          content.language || 'code',
        ),
        h(
          'pre',
          {
            class: 'code-block-content',
            style: {
              margin: 0,
              padding: '12px',
              background: '#1e1e1e',
              color: '#d4d4d4',
              fontSize: '14px',
              fontFamily: 'monospace',
              borderBottomLeftRadius: '6px',
              borderBottomRightRadius: '6px',
              overflow: 'auto',
            },
          },
          h('code', {}, content.code),
        ),
      ])
    }
  },
})
<\/script>

<style scoped>
.code-block-wrapper {
  width: 100%;
  max-width: 100%;
}
</style>
`,oe=`<template>
  <tr-bubble-provider :content-renderer-matches="contentRendererMatches" :content-attributes="contentAttributes">
    <tr-bubble
      content="最终答案：1 + 1 在二进制中等于 10。"
      reasoning_content="先按十进制理解 1 + 1 = 2，再把 2 转成二进制，结果是 10。"
      :avatar="aiAvatar"
    ></tr-bubble>
  </tr-bubble-provider>
</template>

<script setup lang="ts">
import {
  BubbleRendererMatchPriority,
  type BubbleContentAttributesConfig,
  type BubbleContentRendererMatch,
  TrBubble,
  TrBubbleProvider,
} from '@opentiny/tiny-robot'
import { IconAi } from '@opentiny/tiny-robot-svgs'
import { h, markRaw } from 'vue'
import RecursiveReasoningRenderer from './RecursiveReasoningRenderer.vue'

const aiAvatar = h(IconAi, { style: { fontSize: '32px' } })

const contentRendererMatches: BubbleContentRendererMatch[] = [
  {
    find: (message) => typeof message.reasoning_content === 'string',
    renderer: markRaw(RecursiveReasoningRenderer),
    priority: BubbleRendererMatchPriority.NORMAL - 1,
    attributes: { 'data-renderer': 'custom-recursive-reasoning' },
  },
]

const contentAttributes: BubbleContentAttributesConfig = (message, content, contentIndex) => {
  const isReasoning = typeof message.reasoning_content === 'string' && message.reasoning_content

  return {
    'data-demo-kind': isReasoning ? 'reasoning' : 'content',
    'data-role': message.role || 'assistant',
    'data-content-type': content.type,
    'data-content-index': contentIndex,
  }
}
<\/script>
`,de=`<script setup lang="ts">
import { Bubble } from '@opentiny/tiny-robot'
import { IconAi } from '@opentiny/tiny-robot-svgs'
import { h, ref } from 'vue'

const aiAvatar = h(IconAi, { style: { fontSize: '32px' } })

const toolCalls = ref([
  {
    id: 'call_0',
    type: 'function',
    function: { name: 'add', arguments: '{"a": 4, "b": 4}' },
  },
  {
    id: 'call_1',
    type: 'function',
    function: { name: 'multiply', arguments: '{"a": 4, "b": 4}' },
  },
])

const state = ref<{
  toolCall: Record<string, { status?: string; open?: boolean; description?: string }>
}>({
  toolCall: {
    call_0: {
      status: 'running',
      open: true,
      description:
        '查询工具支持按城市、日期和天气类型获取实时天气信息，并返回温度、体感温度、风力、湿度、降水概率、空气质量、紫外线指数、能见度、日出日落时间以及未来几小时的天气变化趋势等详细结果。',
    },
    call_1: { open: true },
  },
})

const handleChangeToolCallStatus = () => {
  const allStatus = ['running', 'success', 'failed', 'cancelled']
  const currentStatus = state.value.toolCall.call_0!.status!
  const nextStatus = allStatus[(allStatus.indexOf(currentStatus) + 1) % allStatus.length]
  state.value.toolCall.call_0!.status = nextStatus
}

const handleChangeToolCallArguments = () => {
  const args = toolCalls.value[0]!.function.arguments
  const parsedArgs = JSON.parse(args)
  parsedArgs.a = parsedArgs.a + 1
  toolCalls.value[0]!.function.arguments = JSON.stringify(parsedArgs)
}

const isReplaying = ref(false)

const handleReplaySecondToolCall = async () => {
  const originalArguments = toolCalls.value[1]!.function.arguments

  isReplaying.value = true
  toolCalls.value[1]!.function.arguments = ''
  state.value.toolCall.call_1!.status = 'running'
  for (const char of originalArguments) {
    await new Promise((resolve) => setTimeout(resolve, 100))
    toolCalls.value[1]!.function.arguments += char
  }

  isReplaying.value = false
  state.value.toolCall.call_1!.status = 'success'
}

const handleStateChange = (payload: { key: string; value: unknown }) => {
  if (payload.key === 'toolCall') {
    state.value.toolCall = payload.value as typeof state.value.toolCall
  }
}
<\/script>

<template>
  <div style="display: flex; flex-direction: column; gap: 16px">
    <div style="display: flex; flex-wrap: wrap; gap: 8px; align-items: center">
      <label>
        <input type="checkbox" v-model="state.toolCall.call_0!.open" />
        展开第一个工具调用
      </label>
      <button @click="handleChangeToolCallStatus">切换状态</button>
      <button @click="handleChangeToolCallArguments">修改参数</button>
      <button @click="handleReplaySecondToolCall" :disabled="isReplaying">重放第二个工具调用</button>
    </div>

    <Bubble
      content="我来帮您同时计算这两个算式。"
      :tool_calls="toolCalls"
      :avatar="aiAvatar"
      :state="state"
      @state-change="handleStateChange"
    ></Bubble>
  </div>
</template>
`,re=`<template>
  <div style="display: flex; flex-direction: column; gap: 16px">
    <div style="display: flex; gap: 8px; align-items: center">
      <label>
        <input type="checkbox" v-model="reasoningState.open" />
        展开推理过程
      </label>
      <button @click="replayThinking">重放推理</button>
    </div>

    <Bubble
      :content="content"
      :reasoning_content="reasoningContent"
      :avatar="aiAvatar"
      :state="reasoningState"
      @state-change="handleStateChange"
    ></Bubble>
  </div>
</template>

<script setup lang="ts">
import { Bubble } from '@opentiny/tiny-robot'
import { IconAi } from '@opentiny/tiny-robot-svgs'
import { h, ref } from 'vue'

const aiAvatar = h(IconAi, { style: { fontSize: '32px' } })

const rawContent = \`二进制中1+1的结果是10。\`

const rawReasoningContent = \`首先，用户的问题是：“二进制中1+1的结果是多少，请给出简要回答”。这是一个关于二进制加法的问题。

在二进制系统中，只有两个数字：0和1。当我们将1和1相加时，根据二进制加法规则，1 + 1等于10。这是因为在二进制中，1 + 1产生一个进位，所以结果为0，并进位1，因此写作10。

所以，二进制中1+1的结果是10。

用户要求简要回答，所以我应该直接给出答案，不需要过多解释。

最终回答：二进制中1+1的结果是10。\`

const content = ref(rawContent)
const reasoningContent = ref(rawReasoningContent)

const reasoningState = ref<Record<string, unknown>>({
  thinking: false,
  open: true,
})

const replayThinking = async () => {
  if (reasoningState.value.thinking) {
    return
  }
  reasoningState.value.thinking = true
  reasoningContent.value = ''
  content.value = ''

  for (const char of rawReasoningContent) {
    await new Promise((resolve) => setTimeout(resolve, 10))
    reasoningContent.value += char
  }

  reasoningState.value.thinking = false

  for (const char of rawContent) {
    await new Promise((resolve) => setTimeout(resolve, 10))
    content.value += char
  }
}

const handleStateChange = (payload: { key: string; value: unknown }) => {
  reasoningState.value[payload.key] = payload.value
}
<\/script>
`,pe=`<script setup lang="ts">
import { computed, ref } from 'vue'
import { BubbleRenderers, TrBubble, TrBubbleProvider } from '@opentiny/tiny-robot'
import type { BubbleErrorInfo } from '@opentiny/tiny-robot'

const error = ref<BubbleErrorInfo | null>({
  message: '请求失败，请稍后重试',
  code: 'REQUEST_FAILED',
})

const state = computed(() => ({ error: error.value }))

const toggleError = () => {
  error.value = error.value
    ? null
    : {
        message: '请求失败，请稍后重试',
        code: 'REQUEST_FAILED',
      }
}
<\/script>

<template>
  <div class="error-demo">
    <button type="button" @click="toggleError">
      {{ error ? '清除错误' : '模拟请求失败' }}
    </button>

    <tr-bubble-provider :error-renderer="BubbleRenderers.Error">
      <tr-bubble role="assistant" content="已生成的部分回答" :state="state" />
    </tr-bubble-provider>
  </div>
</template>

<style scoped>
.error-demo {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 16px;
}
</style>
`,ce=`<template>
  <div class="demo">
    <p class="desc">
      外层气泡容器是 Box，里面的每一段内容是 Content。点击下方任意 Box 或 Content，可查看该 DOM 节点上的真实 data-*
      属性。
    </p>

    <div class="preview" @click="handleInspect">
      <tr-bubble-provider :box-attributes="boxAttributes" :content-attributes="contentAttributes">
        <tr-bubble-list :messages="messages" :role-configs="roleConfigs" content-render-mode="split"></tr-bubble-list>
      </tr-bubble-provider>
    </div>

    <pre class="output">{{ output }}</pre>
  </div>
</template>

<script setup lang="ts">
import type {
  BubbleBoxAttributesConfig,
  BubbleContentAttributesConfig,
  BubbleMessage,
  BubbleRoleConfig,
} from '@opentiny/tiny-robot'
import { TrBubbleList, TrBubbleProvider } from '@opentiny/tiny-robot'
import { IconAi, IconUser } from '@opentiny/tiny-robot-svgs'
import { h, ref } from 'vue'

const messages: BubbleMessage[] = [
  { role: 'user', content: '请总结今天会议。' },
  {
    role: 'assistant',
    content: [
      { type: 'text', text: '重点一：支持 BubbleProvider 统一注入 attributes。' },
      { type: 'text', text: '重点二：支持按消息上下文动态生成 attributes。' },
    ],
  },
]

const roleConfigs: Record<string, BubbleRoleConfig> = {
  assistant: {
    avatar: h(IconAi, { style: { fontSize: '28px' } }),
  },
  user: {
    avatar: h(IconUser, { style: { fontSize: '28px' } }),
    placement: 'end',
  },
}

const boxAttributes: BubbleBoxAttributesConfig = (messages, content, contentIndex) => ({
  'data-demo-kind': 'box',
  'data-role': messages[0]?.role || 'unknown',
  'data-message-count': messages.length,
  'data-content-type': content?.type || 'unknown',
  'data-content-index': contentIndex ?? 'unknown',
})

const contentAttributes: BubbleContentAttributesConfig = (message, content, contentIndex) => ({
  'data-demo-kind': 'content',
  'data-role': message.role || 'unknown',
  'data-content-type': content.type,
  'data-content-index': contentIndex,
})

const output = ref('点击预览区域中的节点后，这里会显示该节点上的 data-* 属性。')

const handleInspect = (event: MouseEvent) => {
  const target = event.target as HTMLElement | null
  const element = target?.closest('[data-demo-kind]') as HTMLElement | null

  if (!element) {
    return
  }

  const dataAttributes = Object.fromEntries(
    element
      .getAttributeNames()
      .filter((name) => name.startsWith('data-') && !name.startsWith('data-v-'))
      .map((name) => [name, element.getAttribute(name)]),
  )

  output.value = JSON.stringify(dataAttributes, null, 2)
}
<\/script>

<style scoped>
.demo {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.desc {
  margin: 0;
  font-size: 12px;
  color: #666;
}

.preview {
  padding: 12px;
  border: 1px solid var(--vp-c-divider, #ddd);
  background: var(--vp-c-bg-soft, #f6f6f7);
}

.preview :deep([data-demo-kind]) {
  cursor: pointer;
}

.preview :deep([data-demo-kind='box']) {
  outline: 1px dashed #f59e0b;
}

.preview :deep([data-demo-kind='content']) {
  outline: 1px solid #60a5fa;
}

.output {
  margin: 0;
  padding: 12px;
  font-size: 12px;
  line-height: 1.5;
  color: var(--vp-c-text-1, #213547);
  background: var(--vp-c-bg-soft, #f5f5f5);
  border: 1px solid var(--vp-c-divider, #ddd);
  white-space: pre-wrap;
  word-break: break-word;
}
</style>
`,he=`<template>
  <div style="display: flex; flex-direction: column; gap: 16px">
    <p style="font-size: 12px; color: #666; margin: 0">
      通过 BubbleProvider 配置渲染器，包含 "🎯" 或 "VIP" 的消息会使用自定义渲染器（Box 透明且无 padding）。
    </p>
    <tr-bubble-provider :box-renderer-matches="boxRendererMatches" :content-renderer-matches="contentRendererMatches">
      <div style="display: flex; flex-direction: column; gap: 16px">
        <tr-bubble content="这是一条包含特殊标记的消息：🎯" :avatar="aiAvatar"></tr-bubble>
        <tr-bubble content="这是一条普通消息" :avatar="aiAvatar"></tr-bubble>
        <tr-bubble content="这是一条 VIP 消息" :avatar="aiAvatar"></tr-bubble>
      </div>
    </tr-bubble-provider>
  </div>
</template>

<script setup lang="ts">
import {
  BubbleBoxRendererMatch,
  BubbleBoxRendererProps,
  BubbleContentRendererMatch,
  BubbleContentRendererProps,
  BubbleRendererMatchPriority,
  TrBubble,
  TrBubbleProvider,
} from '@opentiny/tiny-robot'
import { IconAi } from '@opentiny/tiny-robot-svgs'
import { defineComponent, markRaw, h } from 'vue'

const aiAvatar = h(IconAi, { style: { fontSize: '32px' } })

// 自定义 Box 渲染器：透明背景，无 padding
const TransparentBoxRenderer = defineComponent({
  props: {
    placement: String,
    shape: String,
  },
  setup(props: BubbleBoxRendererProps, { slots }) {
    return () =>
      h(
        'div',
        {
          class: 'transparent-box',
          style: {
            background: 'transparent',
            padding: '0',
            border: 'none',
            boxShadow: 'none',
          },
          'data-placement': props.placement,
          'data-shape': props.shape,
        },
        slots.default?.(),
      )
  },
})

// 自定义 Content 渲染器：渐变背景
const CustomContentRenderer = defineComponent({
  props: {
    message: {
      type: Object,
      required: true,
    },
    contentIndex: Number,
  },
  setup(props: BubbleContentRendererProps) {
    return () =>
      h(
        'div',
        {
          style: {
            padding: '12px',
            background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
            color: 'white',
            borderRadius: '8px',
            fontWeight: '500',
            boxShadow: '0 2px 8px rgba(0, 0, 0, 0.1)',
          },
        },
        [h('span', { style: { marginRight: '8px' } }, '✨'), h('span', {}, \`特殊消息：\${props.message.content}\`)],
      )
  },
})

// 检查消息是否为特殊消息
const isSpecialMessage = (message: { content?: unknown }): boolean => {
  return typeof message.content === 'string' && (message.content.includes('🎯') || message.content.includes('VIP'))
}

// 配置 Box 渲染器匹配规则
const boxRendererMatches: BubbleBoxRendererMatch[] = [
  {
    find: (messages) => messages.length > 0 && isSpecialMessage(messages[0]),
    renderer: markRaw(TransparentBoxRenderer),
    priority: BubbleRendererMatchPriority.NORMAL,
  },
]

// 配置 Content 渲染器匹配规则
const contentRendererMatches: BubbleContentRendererMatch[] = [
  {
    find: (message) => isSpecialMessage(message),
    renderer: markRaw(CustomContentRenderer),
    priority: BubbleRendererMatchPriority.NORMAL,
  },
]
<\/script>
`,ue=`<template>
  <div style="display: flex; flex-direction: column; gap: 16px">
    <div style="display: flex; gap: 8px; align-items: center">
      <label>
        <input type="checkbox" v-model="autoScroll" />
        启用自动滚动
      </label>
      <button @click="addMessage">添加消息</button>
      <button :disabled="isImageLoading" @click="loadAsyncImage">
        {{ isImageLoading ? '图片加载中…' : '模拟图片异步加载' }}
      </button>
    </div>

    <div
      class="scroll-container"
      style="height: 300px; border: 1px solid #ddd; border-radius: 4px; overflow-y: auto; padding: 8px"
    >
      <tr-bubble-list :messages="messages" :role-configs="roles" :auto-scroll="autoScroll" style="max-height: 100%">
        <template #after="{ messages: groupMessages }">
          <div
            v-for="message in getAsyncMessages(groupMessages)"
            :key="message.id"
            class="async-content"
            :class="{ 'async-content--end': message.role === 'user' }"
          >
            <template v-if="getImageStatus(message) === 'loaded'">
              <img
                class="async-image"
                :src="earthriseImageUrl"
                alt="从月球地平线上升起的地球"
                @error="setImageStatus(message, 'error')"
              />
              <div class="async-caption">
                <strong>Earthrise · Apollo 8</strong>
                <span>NASA / Bill Anders，1968</span>
              </div>
            </template>
            <div v-else class="async-status">
              {{ getImageStatus(message) === 'loading' ? '图片加载中…' : '图片加载失败' }}
            </div>
          </div>
        </template>
      </tr-bubble-list>
    </div>
  </div>
</template>

<script setup lang="ts">
import { TrBubbleList } from '@opentiny/tiny-robot'
import type { BubbleListProps, BubbleRoleConfig } from '@opentiny/tiny-robot'
import { IconAi, IconUser } from '@opentiny/tiny-robot-svgs'
import { computed, h, onBeforeUnmount, ref } from 'vue'

const aiAvatar = h(IconAi, { style: { fontSize: '32px' } })
const userAvatar = h(IconUser, { style: { fontSize: '32px' } })

const autoScroll = ref(true)
type ImageStatus = 'loading' | 'loaded' | 'error'
type Message = BubbleListProps['messages'][number]

const imageStatuses = ref<Record<string, ImageStatus>>({})
const earthriseImageUrl =
  'https://assets.science.nasa.gov/dynamicimage/assets/science/esd/climate/2023/12/August-2013_1920x1200.jpg?crop=faces%2Cfocalpoint&fit=clip&h=1200&w=1920'
const isImageLoading = computed(() => Object.values(imageStatuses.value).some((status) => status === 'loading'))

const messages = ref<BubbleListProps['messages']>([
  { id: 'message-1', role: 'user', content: '请展示一张经典的太空照片。' },
  { id: 'message-2', role: 'ai', content: '当然，这是 Apollo 8 拍摄的 Earthrise：' },
])

const getImageStatus = (message: Message) => (message.id ? imageStatuses.value[message.id] : undefined)
const getAsyncMessages = (groupMessages: BubbleListProps['messages']) =>
  groupMessages.filter((message) => getImageStatus(message))
const setImageStatus = (message: Message, status: ImageStatus) => {
  if (message.id) {
    imageStatuses.value[message.id] = status
  }
}

const roles: Record<string, BubbleRoleConfig> = {
  ai: { placement: 'start', avatar: aiAvatar },
  user: { placement: 'end', avatar: userAvatar },
}

let messageCount = 2

const addMessage = () => {
  messageCount++
  const role = messageCount % 2 === 0 ? 'ai' : 'user'
  messages.value.push({ id: \`message-\${messageCount}\`, role, content: \`第 \${messageCount} 条消息\` })
}

const imageTimers = new Map<string, number>()

const loadAsyncImage = () => {
  const message = messages.value.at(-1)
  const messageId = message?.id
  if (!message || !messageId) {
    return
  }

  setImageStatus(message, 'loading')
  const timer = window.setTimeout(() => {
    setImageStatus(message, 'loaded')
    imageTimers.delete(messageId)
  }, 500)
  imageTimers.set(messageId, timer)
}

onBeforeUnmount(() => imageTimers.forEach((timer) => window.clearTimeout(timer)))
<\/script>

<style scoped>
:deep([data-role='user']) {
  --tr-bubble-box-bg: var(--tr-color-primary-light);
}

.async-content {
  width: min(240px, 100%);
  overflow: hidden;
  margin-top: 8px;
  border: 1px solid var(--tr-color-border);
  border-radius: 8px;
  background: var(--tr-color-bg-1);
}

.async-content--end {
  margin-left: auto;
}

.async-image {
  display: block;
  width: 100%;
  height: auto;
}

.async-status,
.async-caption {
  padding: 10px 12px;
  font-size: 12px;
}

.async-status {
  color: var(--tr-color-text-secondary);
}

.async-caption {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.async-caption span {
  color: var(--tr-color-text-secondary);
}
</style>
`,ke=`<template>
  <tr-bubble-list :messages="messages" :role-configs="roles"></tr-bubble-list>
</template>

<script setup lang="ts">
import { TrBubbleList } from '@opentiny/tiny-robot'
import type { BubbleListProps, BubbleRoleConfig } from '@opentiny/tiny-robot'
import { IconAi, IconUser } from '@opentiny/tiny-robot-svgs'
import { h } from 'vue'

const aiAvatar = h(IconAi, { style: { fontSize: '32px' } })
const userAvatar = h(IconUser, { style: { fontSize: '32px' } })

const messages: BubbleListProps['messages'] = [
  { role: 'user', content: '用户消息 1' },
  { role: 'ai', content: 'AI 回复 1' },
  { role: 'user', content: '用户消息 2' },
  { role: 'ai', content: 'AI 回复 2' },
]

const roles: Record<string, BubbleRoleConfig> = {
  ai: {
    placement: 'start',
    avatar: aiAvatar,
  },
  user: {
    placement: 'end',
    avatar: userAvatar,
    hidden: true,
  },
}
<\/script>
`,be=`<template>
  <div style="display: flex; flex-direction: column; gap: 16px">
    <p style="font-size: 12px; color: #666; margin: 0">
      满足「contentRenderMode 为 split 且组内只有 1 条消息」时，数组 content 的每一项会单独渲染为一个 box； 否则在同一
      box 内渲染。下例中第一个气泡满足该条件（单条消息 + 数组 content + split），故出现多个 box。
    </p>
    <tr-bubble-list :messages="messages" :role-configs="roles" content-render-mode="split"></tr-bubble-list>
  </div>
</template>

<script setup lang="ts">
import { TrBubbleList } from '@opentiny/tiny-robot'
import type { BubbleListProps, BubbleRoleConfig } from '@opentiny/tiny-robot'
import { IconAi, IconUser } from '@opentiny/tiny-robot-svgs'
import { h } from 'vue'

const aiAvatar = h(IconAi, { style: { fontSize: '32px' } })
const userAvatar = h(IconUser, { style: { fontSize: '32px' } })

// 第一个气泡：单条消息 + content 为数组，且 contentRenderMode="split" → 每项单独一个 box
// 第二、三个气泡：单条消息 + content 为字符串 → 各一个 box
const messages: BubbleListProps['messages'] = [
  {
    role: 'user',
    content: [
      { type: 'text', text: '数组第一项' },
      { type: 'text', text: '数组第二项' },
      { type: 'text', text: '数组第三项' },
    ],
  },
  {
    role: 'ai',
    content: '单条消息，字符串 content，一个 box',
  },
  {
    role: 'user',
    content: '单条消息，字符串 content，一个 box',
  },
]

const roles: Record<string, BubbleRoleConfig> = {
  ai: {
    placement: 'start',
    avatar: aiAvatar,
  },
  user: {
    placement: 'end',
    avatar: userAvatar,
  },
}
<\/script>

<style scoped>
:deep([data-role='user']) {
  --tr-bubble-box-bg: var(--tr-color-primary-light);
}
</style>
`,ge=`<template>
  <div style="display: flex; flex-direction: column; gap: 16px">
    <p style="font-size: 12px; color: #666; margin: 0">
      通过自定义分组函数控制 BubbleList 的展示逻辑：
      <br />
      - 「按时间间隔分组」：时间间隔超过 5 秒则开启新分组
      <br />
      - 「按对话轮次分组」：每一轮 user 提问及其后续 ai/system 回复视为一组
    </p>

    <div style="display: flex; gap: 8px; margin: 8px 0">
      <button
        type="button"
        style="padding: 4px 8px; font-size: 12px"
        :style="activeMode === 'time' ? activeButtonStyle : inactiveButtonStyle"
        @click="activeMode = 'time'"
      >
        按时间间隔分组
      </button>
      <button
        type="button"
        style="padding: 4px 8px; font-size: 12px"
        :style="activeMode === 'turn' ? activeButtonStyle : inactiveButtonStyle"
        @click="activeMode = 'turn'"
      >
        按对话轮次分组
      </button>
    </div>

    <tr-bubble-list :messages="messages" :role-configs="roles" :group-strategy="customGroupStrategy"></tr-bubble-list>
  </div>
</template>

<script setup lang="ts">
import { TrBubbleList } from '@opentiny/tiny-robot'
import type { BubbleListProps, BubbleMessage, BubbleMessageGroup, BubbleRoleConfig } from '@opentiny/tiny-robot'
import { IconAi, IconUser } from '@opentiny/tiny-robot-svgs'
import { h, ref } from 'vue'

const aiAvatar = h(IconAi, { style: { fontSize: '32px' } })
const userAvatar = h(IconUser, { style: { fontSize: '32px' } })

// 示例消息，包含时间戳，方便进行时间分组演示
type MessageWithTimestamp = BubbleListProps['messages'][0] & { timestamp?: number }

const messages: MessageWithTimestamp[] = [
  { role: 'user', content: '用户：第一次提问（t=0s）', timestamp: 0 },
  { role: 'ai', content: 'AI：第一次回答（t=1s，同一轮对话）', timestamp: 1000 },
  { role: 'system', content: 'System：提示信息（t=2s，同一轮对话）', timestamp: 2000 },
  { role: 'user', content: '用户：第二次提问（t=10s，新一轮对话）', timestamp: 10000 },
  { role: 'ai', content: 'AI：第二次回答（t=11s，同一轮对话）', timestamp: 11000 },
  { role: 'user', content: '用户：第三次提问（t=25s，新一轮对话）', timestamp: 25000 },
  { role: 'ai', content: 'AI：第三次回答（t=35s，时间间隔较大）', timestamp: 35000 },
]

const roles: Record<string, BubbleRoleConfig> = {
  ai: {
    placement: 'start',
    avatar: aiAvatar,
  },
  user: {
    placement: 'end',
    avatar: userAvatar,
  },
  system: {
    placement: 'start',
  },
}

// 当前分组模式：'time' | 'turn'
const activeMode = ref<'time' | 'turn'>('time')

// 按时间间隔分组：相邻消息时间差超过 5 秒则开启新分组
const groupByTime = (msgs: BubbleMessage[]): BubbleMessageGroup[] => {
  const groups: BubbleMessageGroup[] = []
  const TIME_THRESHOLD = 5000

  for (const [index, message] of msgs.entries()) {
    const msgWithTimestamp = message as MessageWithTimestamp
    const lastGroup = groups[groups.length - 1]

    if (
      !lastGroup ||
      !msgWithTimestamp.timestamp ||
      !(lastGroup.messages[lastGroup.messages.length - 1] as MessageWithTimestamp).timestamp ||
      msgWithTimestamp.timestamp -
        ((lastGroup.messages[lastGroup.messages.length - 1] as MessageWithTimestamp).timestamp || 0) >
        TIME_THRESHOLD
    ) {
      groups.push({
        role: message.role || 'assistant',
        messages: [message],
        messageIndexes: [index],
      })
    } else {
      lastGroup.messages.push(message)
      lastGroup.messageIndexes.push(index)
    }
  }

  return groups
}

// 按对话轮次分组：
// - 以 user 消息作为一轮对话的开始
// - 将后续的 ai/system 消息归入同一组，直到下一条 user 出现
const groupByTurn = (msgs: BubbleMessage[]): BubbleMessageGroup[] => {
  const groups: BubbleMessageGroup[] = []
  let currentGroup: BubbleMessageGroup | null = null

  msgs.forEach((message, index) => {
    const role = message.role || 'assistant'

    if (role === 'user') {
      // 遇到新的 user，开启新一轮对话
      currentGroup = {
        role,
        messages: [message],
        messageIndexes: [index],
      }
      groups.push(currentGroup)
    } else if (currentGroup) {
      // 将 ai/system 等回复归入当前轮次
      currentGroup.messages.push(message)
      currentGroup.messageIndexes.push(index)
    } else {
      // 没有 user 作为起点时，单独成组兜底
      const fallbackGroup: BubbleMessageGroup = {
        role,
        messages: [message],
        messageIndexes: [index],
      }
      groups.push(fallbackGroup)
      currentGroup = fallbackGroup
    }
  })

  return groups
}

// 统一对外暴露的分组函数，根据 activeMode 切换具体实现
const customGroupStrategy = (msgs: BubbleMessage[]): BubbleMessageGroup[] => {
  if (activeMode.value === 'turn') {
    return groupByTurn(msgs)
  }
  return groupByTime(msgs)
}

const activeButtonStyle: Record<string, string> = {
  backgroundColor: '#409eff',
  color: '#fff',
  border: '1px solid #409eff',
  borderRadius: '4px',
}

const inactiveButtonStyle: Record<string, string> = {
  backgroundColor: '#fff',
  color: '#666',
  border: '1px solid #ddd',
  borderRadius: '4px',
}
<\/script>

<style scoped>
:deep([data-role='user']) {
  --tr-bubble-box-bg: var(--tr-color-primary-light);
}
</style>
`,ye=`<template>
  <div style="display: flex; flex-direction: column; gap: 24px">
    <div>
      <p><strong>consecutive 分组策略</strong></p>
      <p style="font-size: 12px; color: #666; margin-bottom: 8px">连续相同角色的消息会被合并为一组</p>
      <tr-bubble-list :messages="messages" :role-configs="roles" group-strategy="consecutive"></tr-bubble-list>
    </div>

    <div>
      <p><strong>divider 分组策略（对比）</strong></p>
      <p style="font-size: 12px; color: #666; margin-bottom: 8px">
        按分割角色分组（每条分割角色消息单独成组，其他消息在两个分割角色之间合并为一组）
      </p>
      <tr-bubble-list :messages="messages" :role-configs="roles" group-strategy="divider"></tr-bubble-list>
    </div>
  </div>
</template>

<script setup lang="ts">
import { TrBubbleList } from '@opentiny/tiny-robot'
import type { BubbleListProps, BubbleRoleConfig } from '@opentiny/tiny-robot'
import { IconAi, IconUser } from '@opentiny/tiny-robot-svgs'
import { h } from 'vue'

const aiAvatar = h(IconAi, { style: { fontSize: '32px' } })
const userAvatar = h(IconUser, { style: { fontSize: '32px' } })
// 系统消息使用简单的圆形作为头像
const systemAvatar = h(
  'div',
  {
    style: {
      width: '32px',
      height: '32px',
      borderRadius: '50%',
      background: '#e0e0e0',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontSize: '16px',
      color: '#666',
    },
  },
  'S',
)

// consecutive：连续相同角色合并为一组；divider：每条分割角色单独成组，其他消息在两分割角色之间合并为一组
const messages: BubbleListProps['messages'] = [
  {
    role: 'user',
    content: '第一条用户消息',
  },
  {
    role: 'user',
    content: '第二条用户消息',
  },
  {
    role: 'ai',
    content: 'AI 回复第一条',
  },
  {
    role: 'ai',
    content: 'AI 回复第二条',
  },
  {
    role: 'system',
    content: '系统通知：这是一条系统消息',
  },
  {
    role: 'system',
    content: '系统通知：另一条系统消息',
  },
  {
    role: 'user',
    content: '第三条用户消息',
  },
]

const roles: Record<string, BubbleRoleConfig> = {
  ai: {
    placement: 'start',
    avatar: aiAvatar,
  },
  user: {
    placement: 'end',
    avatar: userAvatar,
  },
  system: {
    placement: 'start',
    avatar: systemAvatar,
  },
}
<\/script>

<style scoped>
:deep([data-role='user']) {
  --tr-bubble-box-bg: var(--tr-color-primary-light);
}
</style>
`,me=`<template>
  <tr-bubble-list :messages="messages" :role-configs="roles"></tr-bubble-list>
</template>

<script setup lang="ts">
import { TrBubbleList } from '@opentiny/tiny-robot'
import type { BubbleListProps, BubbleRoleConfig } from '@opentiny/tiny-robot'
import { IconAi, IconUser } from '@opentiny/tiny-robot-svgs'
import { h } from 'vue'

const aiAvatar = h(IconAi, { style: { fontSize: '32px' } })
const userAvatar = h(IconUser, { style: { fontSize: '32px' } })

const messages: BubbleListProps['messages'] = [
  { role: 'user', content: '用户消息 1' },
  { role: 'ai', content: 'AI 回复 1' },
  { role: 'user', content: '用户消息 2' },
  { role: 'ai', content: 'AI 回复 2' },
]

const roles: Record<string, BubbleRoleConfig> = {
  ai: {
    placement: 'start',
    avatar: aiAvatar,
  },
  user: {
    placement: 'end',
    avatar: userAvatar,
  },
}
<\/script>

<style scoped>
:deep([data-role='user']) {
  --tr-bubble-box-bg: var(--tr-color-primary-light);
}
</style>
`,Ee=`<template>
  <div style="display: flex; flex-direction: column; gap: 16px">
    <p style="font-size: 12px; color: #666; margin: 0">使用 Markdown 渲染器渲染运行时组件（WebComponent）</p>
    <tr-bubble-provider :store="bubbleStore">
      <tr-bubble
        :avatar="aiAvatar"
        :content="mdContent"
        :fallback-content-renderer="BubbleRenderers.Markdown"
      ></tr-bubble>
    </tr-bubble-provider>
  </div>
</template>

<script setup lang="ts">
import { BubbleRenderers, TrBubble, TrBubbleProvider } from '@opentiny/tiny-robot'
import { IconAi } from '@opentiny/tiny-robot-svgs'
import { defineCustomElement, h, reactive, ref } from 'vue'
import SchemaCard from './schema-card.ce.vue'

const aiAvatar = h(IconAi, { style: { fontSize: '32px' } })

const bubbleStore = reactive({
  mdConfig: { html: true },
  dompurifyConfig: { ADD_TAGS: ['schema-card'], ADD_ATTR: ['schema'] },
})

const schemaObj = ref(
  JSON.stringify({
    componentName: 'Page',
    children: [
      { componentName: 'Text', props: { text: '运行时渲染器文本' } },
      { componentName: 'Button', props: { text: '运行时渲染器按钮' } },
    ],
  }),
)

// 注册自定义元素
if (!customElements.get('schema-card')) {
  const CardElement = defineCustomElement(SchemaCard)
  customElements.define('schema-card', CardElement)
}

const mdContent = \`# Markdown 标题

**加粗文本**

<schema-card schema='\${schemaObj.value}'></schema-card>
\`
<\/script>
`,Ce=`<template>
  <tr-bubble content="消息内容" :avatar="aiAvatar">
    <template #prefix>
      <div style="background: #e3f2fd; color: #1976d2; padding: 4px 8px; border-radius: 4px; font-size: 12px">
        前缀插槽
      </div>
    </template>
    <template #suffix>
      <div style="background: #f3e5f5; color: #7b1fa2; padding: 4px 8px; border-radius: 4px; font-size: 12px">
        后缀插槽
      </div>
    </template>
    <template #content-footer>
      <div
        style="
          background: #e8f5e9;
          color: #388e3c;
          padding: 4px 8px;
          border-radius: 4px;
          font-size: 12px;
          margin-top: 8px;
        "
      >
        内容底部插槽
      </div>
    </template>
    <template #after>
      <div
        style="
          background: #fff3e0;
          color: #f57c00;
          padding: 4px 8px;
          border-radius: 4px;
          font-size: 12px;
          margin-top: 8px;
        "
      >
        后置插槽
      </div>
    </template>
  </tr-bubble>
</template>

<script setup lang="ts">
import { TrBubble } from '@opentiny/tiny-robot'
import { IconAi } from '@opentiny/tiny-robot-svgs'
import { h } from 'vue'

const aiAvatar = h(IconAi, { style: { fontSize: '32px' } })
<\/script>
`,ve=`<template>
  <div style="display: flex; flex-direction: column; gap: 24px">
    <div>
      <p><strong>默认内容解析（使用 message.content）</strong></p>
      <tr-bubble :content="message.content" :avatar="aiAvatar"></tr-bubble>
    </div>

    <div>
      <p><strong>自定义内容解析（从 message.state 字段提取）</strong></p>
      <tr-bubble v-bind="message" :avatar="aiAvatar" :content-resolver="customResolver"></tr-bubble>
    </div>

    <div>
      <p><strong>自定义内容解析（组合多个字段）</strong></p>
      <tr-bubble v-bind="message" :avatar="aiAvatar" :content-resolver="combinedResolver"></tr-bubble>
    </div>
  </div>
</template>

<script setup lang="ts">
import { TrBubble } from '@opentiny/tiny-robot'
import { IconAi } from '@opentiny/tiny-robot-svgs'
import type { BubbleMessage, ChatMessageContent } from '@opentiny/tiny-robot'
import { h } from 'vue'

const aiAvatar = h(IconAi, { style: { fontSize: '32px' } })

// 示例消息，将额外数据存储在 state 中
// state 用于存储 UI 相关的数据，不会影响消息内容
const message: BubbleMessage<ChatMessageContent, { text?: string; extra?: string }> = {
  role: 'ai',
  content: '这是默认的 content 字段',
  state: {
    text: '这是从 state.text 字段提取的内容',
    extra: '这是存储在 state.extra 中的自定义数据',
  },
}

// 自定义解析器：从 state.text 字段提取内容
const customResolver = (msg: BubbleMessage): ChatMessageContent | undefined => {
  return msg.state?.text as string | undefined
}

// 组合解析器：组合 content 和 state.extra
const combinedResolver = (msg: BubbleMessage): ChatMessageContent | undefined => {
  const content = (msg.content as string) || ''
  const extra = (msg.state?.extra as string) || ''
  return \`\${content}\\n\\n状态数据：\${extra}\`
}
<\/script>
`,Be=`<template>
  <div style="display: flex; flex-direction: column; gap: 24px">
    <div>
      <p style="font-size: 12px; color: #666; margin-bottom: 8px">
        <strong>single 模式（默认）</strong>：所有内容在一个 box 中渲染
      </p>
      <tr-bubble :content="arrayContent" :avatar="aiAvatar" content-render-mode="single"></tr-bubble>
    </div>

    <div>
      <p style="font-size: 12px; color: #666; margin-bottom: 8px">
        <strong>split 模式</strong>：每个内容项单独一个 box
      </p>
      <tr-bubble :content="arrayContent" :avatar="aiAvatar" content-render-mode="split"></tr-bubble>
    </div>
  </div>
</template>

<script setup lang="ts">
import { TrBubble } from '@opentiny/tiny-robot'
import { IconAi } from '@opentiny/tiny-robot-svgs'
import { h } from 'vue'

const aiAvatar = h(IconAi, { style: { fontSize: '32px' } })

const arrayContent = [
  { type: 'text', text: '第一条内容' },
  { type: 'text', text: '第二条内容' },
  { type: 'text', text: '第三条内容' },
]
<\/script>
`,Ae=`<template>
  <div style="display: flex; flex-direction: column; gap: 16px">
    <div>
      <p><strong>纯图片</strong></p>
      <tr-bubble :content="images" :avatar="aiAvatar"></tr-bubble>
    </div>

    <div>
      <p><strong>图片在前、文本在后</strong></p>
      <tr-bubble :content="imageFirst" :avatar="aiAvatar" content-render-mode="single"></tr-bubble>
    </div>

    <div>
      <p><strong>文本在前、图片在后</strong></p>
      <tr-bubble :content="textFirst" :avatar="aiAvatar" content-render-mode="single"></tr-bubble>
    </div>
  </div>
</template>

<script setup lang="ts">
import { TrBubble } from '@opentiny/tiny-robot'
import { IconAi } from '@opentiny/tiny-robot-svgs'
import { h } from 'vue'

const aiAvatar = h(IconAi, { style: { fontSize: '32px' } })

const images = [
  { type: 'image_url', image_url: { url: 'https://picsum.photos/seed/tiny-robot-bubble-1/400/300' } },
  { type: 'image_url', image_url: { url: 'https://picsum.photos/seed/tiny-robot-bubble-2/400/300' } },
]

const imageFirst = [
  { type: 'image_url', image_url: { url: 'https://picsum.photos/seed/tiny-robot-bubble-3/400/300' } },
  { type: 'text', text: '图片后的文本与图片显示在同一个气泡中。' },
]

const textFirst = [
  { type: 'text', text: '文本后的图片也显示在同一个气泡中。' },
  { type: 'image_url', image_url: { url: 'https://picsum.photos/seed/tiny-robot-bubble-4/400/300' } },
]
<\/script>
`,fe=`<template>
  <tr-bubble :content="mdContent" :avatar="aiAvatar" :fallback-content-renderer="BubbleRenderers.Markdown"></tr-bubble>
</template>

<script setup lang="ts">
import { BubbleRenderers, TrBubble } from '@opentiny/tiny-robot'
import { IconAi } from '@opentiny/tiny-robot-svgs'
import { h } from 'vue'

const aiAvatar = h(IconAi, { style: { fontSize: '32px' } })

const mdContent = \`# 标题

**加粗文本** *斜体文本* ~~删除线~~

- 列表项 1
- 列表项 2
\`
<\/script>
`,Fe=`<template>
  <div style="display: flex; flex-direction: column; gap: 16px">
    <button :disabled="streaming" @click="resetStreamContent">
      {{ streaming ? '正在输出…' : '点击展示流式文本' }}
    </button>
    <tr-bubble :content="streamContent" :avatar="aiAvatar" />
  </div>
</template>

<script setup lang="ts">
import { TrBubble } from '@opentiny/tiny-robot'
import { IconAi } from '@opentiny/tiny-robot-svgs'
import { h, onBeforeUnmount, ref } from 'vue'

const aiAvatar = h(IconAi, { style: { fontSize: '32px' } })

const fullText = '这是一段流式输出的文本内容。'
const streamContent = ref('点击上方按钮开始流式输出文本')
const streaming = ref(false)
let runId = 0

const resetStreamContent = async () => {
  const currentRunId = ++runId
  streaming.value = true
  streamContent.value = ''
  for (const char of fullText) {
    if (currentRunId !== runId) return
    streamContent.value += char
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  if (currentRunId === runId) streaming.value = false
}

onBeforeUnmount(() => {
  runId += 1
})
<\/script>
`,De=`<template>
  <div style="display: flex; flex-direction: column; gap: 16px">
    <label>
      <input type="checkbox" v-model="loading" />
      加载中
    </label>
    <tr-bubble content="这是一条消息内容" :avatar="aiAvatar" :loading="loading"></tr-bubble>
  </div>
</template>

<script setup lang="ts">
import { TrBubble } from '@opentiny/tiny-robot'
import { IconAi } from '@opentiny/tiny-robot-svgs'
import { h, ref } from 'vue'

const aiAvatar = h(IconAi, { style: { fontSize: '32px' } })
const loading = ref(true)
<\/script>
`,xe=`<template>
  <div style="display: flex; flex-direction: column; gap: 16px">
    <tr-bubble content="形状: rounded" placement="start" shape="rounded"></tr-bubble>
    <tr-bubble content="形状: corner" placement="start" shape="corner"></tr-bubble>
    <tr-bubble content="形状: none" placement="start" shape="none"></tr-bubble>
  </div>
</template>

<script setup lang="ts">
import { TrBubble } from '@opentiny/tiny-robot'
<\/script>
`,_e=`<template>
  <div style="display: flex; flex-direction: column; gap: 16px">
    <tr-bubble
      content="用户消息"
      :avatar="userAvatar"
      placement="end"
      style="--tr-bubble-box-bg: var(--tr-color-primary-light)"
    ></tr-bubble>
    <tr-bubble content="AI 回复消息" :avatar="aiAvatar" placement="start"></tr-bubble>
  </div>
</template>

<script setup lang="ts">
import { TrBubble } from '@opentiny/tiny-robot'
import { IconAi, IconUser } from '@opentiny/tiny-robot-svgs'
import { h } from 'vue'

const aiAvatar = h(IconAi, { style: { fontSize: '32px' } })
const userAvatar = h(IconUser, { style: { fontSize: '32px' } })
<\/script>
`,Te=`<template>
  <tr-bubble content="TinyRobot 可以帮助你构建聊天和 AI 对话界面。"></tr-bubble>
</template>

<script setup lang="ts">
import { TrBubble } from '@opentiny/tiny-robot'
<\/script>
`,We=JSON.parse('{"title":"Bubble 气泡组件","description":"","frontmatter":{"outline":[1,4]},"headers":[],"relativePath":"components/bubble.md","filePath":"components/bubble.md"}'),Re={name:"components/bubble.md"},Me=Object.assign(Re,{setup(Se){const m=u();d(async()=>{m.value=(await r(async()=>{const{default:a}=await import("./chunks/ask-user-options.Cq14rA-m.js");return{default:a}},__vite__mapDeps([0,1,2]))).default});const E=u();d(async()=>{E.value=(await r(async()=>{const{default:a}=await import("./chunks/ask-user-kit.BpcA7Nnz.js");return{default:a}},__vite__mapDeps([3,1,2,4]))).default});const C=u();d(async()=>{C.value=(await r(async()=>{const{default:a}=await import("./chunks/ask-user-text-confirm.yfvjlDq6.js");return{default:a}},__vite__mapDeps([5,1,2]))).default});const v=u();d(async()=>{v.value=(await r(async()=>{const{default:a}=await import("./chunks/ask-user-multiple.efW_0uNo.js");return{default:a}},__vite__mapDeps([6,1,2]))).default});const B=u();d(async()=>{B.value=(await r(async()=>{const{default:a}=await import("./chunks/ask-user-choice.pLBIyICh.js");return{default:a}},__vite__mapDeps([7,1,2]))).default});const A=u();d(async()=>{A.value=(await r(async()=>{const{default:a}=await import("./chunks/tool-approval.CRi6pmoP.js");return{default:a}},__vite__mapDeps([8,1,2,4]))).default});const f=u();d(async()=>{f.value=(await r(async()=>{const{default:a}=await import("./chunks/state-change.DnYRFM63.js");return{default:a}},__vite__mapDeps([9,1,2]))).default});const F=u();d(async()=>{F.value=(await r(async()=>{const{default:a}=await import("./chunks/custom-renderer.DX7IoIh1.js");return{default:a}},__vite__mapDeps([10,1,2]))).default});const D=u();d(async()=>{D.value=(await r(async()=>{const{default:a}=await import("./chunks/custom-composite-renderer._rb-w3xT.js");return{default:a}},__vite__mapDeps([11,1,2]))).default});const x=u();d(async()=>{x.value=(await r(async()=>{const{default:a}=await import("./chunks/tools.Cc43P1e6.js");return{default:a}},__vite__mapDeps([12,2,1]))).default});const _=u();d(async()=>{_.value=(await r(async()=>{const{default:a}=await import("./chunks/reasoning.CFwpSFDr.js");return{default:a}},__vite__mapDeps([13,2,1]))).default});const T=u();d(async()=>{T.value=(await r(async()=>{const{default:a}=await import("./chunks/error.D2J1Dg6E.js");return{default:a}},__vite__mapDeps([14,1,2]))).default});const R=u();d(async()=>{R.value=(await r(async()=>{const{default:a}=await import("./chunks/provider-attributes.Bx4twm3M.js");return{default:a}},__vite__mapDeps([15,1,2]))).default});const S=u();d(async()=>{S.value=(await r(async()=>{const{default:a}=await import("./chunks/provider-renderer.4wJ3lzKc.js");return{default:a}},__vite__mapDeps([16,1,2]))).default});const w=u();d(async()=>{w.value=(await r(async()=>{const{default:a}=await import("./chunks/list-auto-scroll.t9zJl24m.js");return{default:a}},__vite__mapDeps([17,2,1]))).default});const I=u();d(async()=>{I.value=(await r(async()=>{const{default:a}=await import("./chunks/list-hidden.DQDNyqrX.js");return{default:a}},__vite__mapDeps([18,1,2]))).default});const W=u();d(async()=>{W.value=(await r(async()=>{const{default:a}=await import("./chunks/list-array-content.XoCOtKqS.js");return{default:a}},__vite__mapDeps([19,1,2]))).default});const M=u();d(async()=>{M.value=(await r(async()=>{const{default:a}=await import("./chunks/list-custom-group.DvTb_KT5.js");return{default:a}},__vite__mapDeps([20,1,2]))).default});const P=u();d(async()=>{P.value=(await r(async()=>{const{default:a}=await import("./chunks/list-consecutive.CLMN8oGQ.js");return{default:a}},__vite__mapDeps([21,1,2]))).default});const Z=u();d(async()=>{Z.value=(await r(async()=>{const{default:a}=await import("./chunks/list.CRogWSsD.js");return{default:a}},__vite__mapDeps([22,1,2]))).default});const q=u();d(async()=>{q.value=(await r(async()=>{const{default:a}=await import("./chunks/schema-render.DlNCfjAx.js");return{default:a}},__vite__mapDeps([23,2,1]))).default});const L=u();d(async()=>{L.value=(await r(async()=>{const{default:a}=await import("./chunks/slots.COichm2n.js");return{default:a}},__vite__mapDeps([24,1,2]))).default});const G=u();d(async()=>{G.value=(await r(async()=>{const{default:a}=await import("./chunks/content-resolver.BIEYcRVy.js");return{default:a}},__vite__mapDeps([25,1,2]))).default});const X=u();d(async()=>{X.value=(await r(async()=>{const{default:a}=await import("./chunks/content-render-mode.D7UOyoAj.js");return{default:a}},__vite__mapDeps([26,1,2]))).default});const U=u();d(async()=>{U.value=(await r(async()=>{const{default:a}=await import("./chunks/image.D0ucH0Jt.js");return{default:a}},__vite__mapDeps([27,1,2]))).default});const J=u();d(async()=>{J.value=(await r(async()=>{const{default:a}=await import("./chunks/markdown.DWhffM9M.js");return{default:a}},__vite__mapDeps([28,1,2]))).default});const V=u();d(async()=>{V.value=(await r(async()=>{const{default:a}=await import("./chunks/streaming.OWpJWp1Q.js");return{default:a}},__vite__mapDeps([29,1,2]))).default});const O=u();d(async()=>{O.value=(await r(async()=>{const{default:a}=await import("./chunks/loading.CkQHdjkn.js");return{default:a}},__vite__mapDeps([30,2,1]))).default});const z=u();d(async()=>{z.value=(await r(async()=>{const{default:a}=await import("./chunks/shape.Drh8FHsn.js");return{default:a}},__vite__mapDeps([31,1,2]))).default});const N=u();d(async()=>{N.value=(await r(async()=>{const{default:a}=await import("./chunks/avatar-and-placement.CjZoVl2l.js");return{default:a}},__vite__mapDeps([32,1,2]))).default});const n=$(!0),j=u();return d(async()=>{j.value=(await r(async()=>{const{default:a}=await import("./chunks/basic.CShhcrBK.js");return{default:a}},__vite__mapDeps([33,1,2]))).default}),(a,e)=>{const o=Y("ClientOnly");return Q(),H("div",null,[e[31]||(e[31]=y("",8)),p(t(s(k),null,null,512),[[c,n.value]]),t(o,null,{default:i(()=>[t(s(b),{title:"基础气泡",description:"使用 content 展示一条默认气泡消息。",locale:"",select:"vue",order:"vue,react,html",github:"",gitlab:"",theme:"",lightTheme:"",darkTheme:"",stackblitz:"%7B%22show%22%3Afalse%7D",codesandbox:"%7B%22show%22%3Afalse%7D",codeplayer:"%7B%22show%22%3Afalse%7D",playground:"%7B%22show%22%3Atrue%7D",files:"%7B%22vue%22%3A%7B%7D%2C%22react%22%3A%7B%7D%2C%22html%22%3A%7B%7D%7D",scope:"",htmlWriteWay:"write",background:"undefined",visible:!0,onMount:e[0]||(e[0]=()=>{n.value=!1}),vueCode:s(Te)},h({_:2},[j.value?{name:"vue",fn:i(()=>[t(s(j))]),key:"0"}:void 0]),1032,["vueCode"])]),_:1}),e[32]||(e[32]=y("",3)),p(t(s(k),null,null,512),[[c,n.value]]),t(o,null,{default:i(()=>[t(s(b),{title:"头像和位置",description:"为不同角色配置头像，并使用 placement 控制气泡对齐方向。",locale:"",select:"vue",order:"vue,react,html",github:"",gitlab:"",theme:"",lightTheme:"",darkTheme:"",stackblitz:"%7B%22show%22%3Afalse%7D",codesandbox:"%7B%22show%22%3Afalse%7D",codeplayer:"%7B%22show%22%3Afalse%7D",playground:"%7B%22show%22%3Atrue%7D",files:"%7B%22vue%22%3A%7B%7D%2C%22react%22%3A%7B%7D%2C%22html%22%3A%7B%7D%7D",scope:"",htmlWriteWay:"write",background:"undefined",visible:!0,onMount:e[1]||(e[1]=()=>{n.value=!1}),vueCode:s(_e)},h({_:2},[N.value?{name:"vue",fn:i(()=>[t(s(N))]),key:"0"}:void 0]),1032,["vueCode"])]),_:1}),e[33]||(e[33]=y("",3)),p(t(s(k),null,null,512),[[c,n.value]]),t(o,null,{default:i(()=>[t(s(b),{title:"气泡形状",description:"对比 corner、rounded 和 none 三种气泡形状。",locale:"",select:"vue",order:"vue,react,html",github:"",gitlab:"",theme:"",lightTheme:"",darkTheme:"",stackblitz:"%7B%22show%22%3Afalse%7D",codesandbox:"%7B%22show%22%3Afalse%7D",codeplayer:"%7B%22show%22%3Afalse%7D",playground:"%7B%22show%22%3Atrue%7D",files:"%7B%22vue%22%3A%7B%7D%2C%22react%22%3A%7B%7D%2C%22html%22%3A%7B%7D%7D",scope:"",htmlWriteWay:"write",background:"undefined",visible:!0,onMount:e[2]||(e[2]=()=>{n.value=!1}),vueCode:s(xe)},h({_:2},[z.value?{name:"vue",fn:i(()=>[t(s(z))]),key:"0"}:void 0]),1032,["vueCode"])]),_:1}),e[34]||(e[34]=l("h4",{id:"加载状态",tabindex:"-1"},[g("加载状态 "),l("a",{class:"header-anchor",href:"#加载状态","aria-label":'Permalink to "加载状态"'},"​")],-1)),e[35]||(e[35]=l("p",null,[g("通过 "),l("code",null,"loading"),g(" 设置加载中状态")],-1)),p(t(s(k),null,null,512),[[c,n.value]]),t(o,null,{default:i(()=>[t(s(b),{title:"加载状态",description:"使用 loading 展示消息生成前的等待状态。",locale:"",select:"vue",order:"vue,react,html",github:"",gitlab:"",theme:"",lightTheme:"",darkTheme:"",stackblitz:"%7B%22show%22%3Afalse%7D",codesandbox:"%7B%22show%22%3Afalse%7D",codeplayer:"%7B%22show%22%3Afalse%7D",playground:"%7B%22show%22%3Atrue%7D",files:"%7B%22vue%22%3A%7B%7D%2C%22react%22%3A%7B%7D%2C%22html%22%3A%7B%7D%7D",scope:"",htmlWriteWay:"write",background:"undefined",visible:!0,onMount:e[3]||(e[3]=()=>{n.value=!1}),vueCode:s(De)},h({_:2},[O.value?{name:"vue",fn:i(()=>[t(s(O))]),key:"0"}:void 0]),1032,["vueCode"])]),_:1}),e[36]||(e[36]=l("h4",{id:"流式文本",tabindex:"-1"},[g("流式文本 "),l("a",{class:"header-anchor",href:"#流式文本","aria-label":'Permalink to "流式文本"'},"​")],-1)),e[37]||(e[37]=l("p",null,[l("code",null,"content"),g(" 属性是响应式的，动态设置 "),l("code",null,"content"),g(" 即可实现流式文本")],-1)),p(t(s(k),null,null,512),[[c,n.value]]),t(o,null,{default:i(()=>[t(s(b),{title:"流式文本",description:"持续更新响应式 content，模拟 AI 回复逐步生成的过程。",locale:"",select:"vue",order:"vue,react,html",github:"",gitlab:"",theme:"",lightTheme:"",darkTheme:"",stackblitz:"%7B%22show%22%3Afalse%7D",codesandbox:"%7B%22show%22%3Afalse%7D",codeplayer:"%7B%22show%22%3Afalse%7D",playground:"%7B%22show%22%3Atrue%7D",files:"%7B%22vue%22%3A%7B%7D%2C%22react%22%3A%7B%7D%2C%22html%22%3A%7B%7D%7D",scope:"",htmlWriteWay:"write",background:"undefined",visible:!0,onMount:e[4]||(e[4]=()=>{n.value=!1}),vueCode:s(Fe)},h({_:2},[V.value?{name:"vue",fn:i(()=>[t(s(V))]),key:"0"}:void 0]),1032,["vueCode"])]),_:1}),e[38]||(e[38]=y("",4)),p(t(s(k),null,null,512),[[c,n.value]]),t(o,null,{default:i(()=>[t(s(b),{title:"Markdown 内容",description:"配置 Markdown 渲染器展示格式化文本。",locale:"",select:"vue",order:"vue,react,html",github:"",gitlab:"",theme:"",lightTheme:"",darkTheme:"",stackblitz:"%7B%22show%22%3Afalse%7D",codesandbox:"%7B%22show%22%3Afalse%7D",codeplayer:"%7B%22show%22%3Afalse%7D",playground:"%7B%22show%22%3Atrue%7D",files:"%7B%22vue%22%3A%7B%7D%2C%22react%22%3A%7B%7D%2C%22html%22%3A%7B%7D%7D",scope:"",htmlWriteWay:"write",background:"undefined",visible:!0,onMount:e[5]||(e[5]=()=>{n.value=!1}),vueCode:s(fe)},h({_:2},[J.value?{name:"vue",fn:i(()=>[t(s(J))]),key:"0"}:void 0]),1032,["vueCode"])]),_:1}),e[39]||(e[39]=y("",4)),p(t(s(k),null,null,512),[[c,n.value]]),t(o,null,{default:i(()=>[t(s(b),{title:"图片与图文混排",description:"使用固定的公开图片展示多图，以及图片位于文本前后的混合内容。",locale:"",select:"vue",order:"vue,react,html",github:"",gitlab:"",theme:"",lightTheme:"",darkTheme:"",stackblitz:"%7B%22show%22%3Afalse%7D",codesandbox:"%7B%22show%22%3Afalse%7D",codeplayer:"%7B%22show%22%3Afalse%7D",playground:"%7B%22show%22%3Atrue%7D",files:"%7B%22vue%22%3A%7B%7D%2C%22react%22%3A%7B%7D%2C%22html%22%3A%7B%7D%7D",scope:"",htmlWriteWay:"write",background:"undefined",visible:!0,onMount:e[6]||(e[6]=()=>{n.value=!1}),vueCode:s(Ae)},h({_:2},[U.value?{name:"vue",fn:i(()=>[t(s(U))]),key:"0"}:void 0]),1032,["vueCode"])]),_:1}),e[40]||(e[40]=y("",3)),p(t(s(k),null,null,512),[[c,n.value]]),t(o,null,{default:i(()=>[t(s(b),{title:"内容渲染模式",description:"对比 single 与 split 模式处理数组内容时的布局差异。",locale:"",select:"vue",order:"vue,react,html",github:"",gitlab:"",theme:"",lightTheme:"",darkTheme:"",stackblitz:"%7B%22show%22%3Afalse%7D",codesandbox:"%7B%22show%22%3Afalse%7D",codeplayer:"%7B%22show%22%3Afalse%7D",playground:"%7B%22show%22%3Atrue%7D",files:"%7B%22vue%22%3A%7B%7D%2C%22react%22%3A%7B%7D%2C%22html%22%3A%7B%7D%7D",scope:"",htmlWriteWay:"write",background:"undefined",visible:!0,onMount:e[7]||(e[7]=()=>{n.value=!1}),vueCode:s(Be)},h({_:2},[X.value?{name:"vue",fn:i(()=>[t(s(X))]),key:"0"}:void 0]),1032,["vueCode"])]),_:1}),e[41]||(e[41]=y("",4)),p(t(s(k),null,null,512),[[c,n.value]]),t(o,null,{default:i(()=>[t(s(b),{title:"自定义内容解析",description:"使用 contentResolver 从消息的自定义字段中提取展示内容。",locale:"",select:"vue",order:"vue,react,html",github:"",gitlab:"",theme:"",lightTheme:"",darkTheme:"",stackblitz:"%7B%22show%22%3Afalse%7D",codesandbox:"%7B%22show%22%3Afalse%7D",codeplayer:"%7B%22show%22%3Afalse%7D",playground:"%7B%22show%22%3Atrue%7D",files:"%7B%22vue%22%3A%7B%7D%2C%22react%22%3A%7B%7D%2C%22html%22%3A%7B%7D%7D",scope:"",htmlWriteWay:"write",background:"undefined",visible:!0,onMount:e[8]||(e[8]=()=>{n.value=!1}),vueCode:s(ve)},h({_:2},[G.value?{name:"vue",fn:i(()=>[t(s(G))]),key:"0"}:void 0]),1032,["vueCode"])]),_:1}),e[42]||(e[42]=y("",3)),p(t(s(k),null,null,512),[[c,n.value]]),t(o,null,{default:i(()=>[t(s(b),{title:"插槽扩展",description:"通过 prefix、suffix、content-footer 和 after 插槽扩展气泡区域。",locale:"",select:"vue",order:"vue,react,html",github:"",gitlab:"",theme:"",lightTheme:"",darkTheme:"",stackblitz:"%7B%22show%22%3Afalse%7D",codesandbox:"%7B%22show%22%3Afalse%7D",codeplayer:"%7B%22show%22%3Afalse%7D",playground:"%7B%22show%22%3Atrue%7D",files:"%7B%22vue%22%3A%7B%7D%2C%22react%22%3A%7B%7D%2C%22html%22%3A%7B%7D%7D",scope:"",htmlWriteWay:"write",background:"undefined",visible:!0,onMount:e[9]||(e[9]=()=>{n.value=!1}),vueCode:s(Ce)},h({_:2},[L.value?{name:"vue",fn:i(()=>[t(s(L))]),key:"0"}:void 0]),1032,["vueCode"])]),_:1}),e[43]||(e[43]=l("h4",{id:"schema-卡片渲染",tabindex:"-1"},[g("Schema 卡片渲染 "),l("a",{class:"header-anchor",href:"#schema-卡片渲染","aria-label":'Permalink to "Schema 卡片渲染"'},"​")],-1)),p(t(s(k),null,null,512),[[c,n.value]]),t(o,null,{default:i(()=>[t(s(b),{title:"Schema 卡片渲染",description:"将结构化消息匹配到自定义卡片渲染器。",locale:"",select:"vue",order:"vue,react,html",github:"",gitlab:"",theme:"",lightTheme:"",darkTheme:"",stackblitz:"%7B%22show%22%3Afalse%7D",codesandbox:"%7B%22show%22%3Afalse%7D",codeplayer:"%7B%22show%22%3Afalse%7D",playground:"%7B%22show%22%3Afalse%7D",files:"%7B%22vue%22%3A%7B%22schema-render.vue%22%3A%7B%22filename%22%3A%22..%2F..%2Fdemos%2Fbubble%2Fschema-render.vue%22%2C%22code%22%3A%22%3Ctemplate%3E%5Cn%20%20%3Cdiv%20style%3D%5C%22display%3A%20flex%3B%20flex-direction%3A%20column%3B%20gap%3A%2016px%5C%22%3E%5Cn%20%20%20%20%3Cp%20style%3D%5C%22font-size%3A%2012px%3B%20color%3A%20%23666%3B%20margin%3A%200%5C%22%3E%E4%BD%BF%E7%94%A8%20Markdown%20%E6%B8%B2%E6%9F%93%E5%99%A8%E6%B8%B2%E6%9F%93%E8%BF%90%E8%A1%8C%E6%97%B6%E7%BB%84%E4%BB%B6%EF%BC%88WebComponent%EF%BC%89%3C%2Fp%3E%5Cn%20%20%20%20%3Ctr-bubble-provider%20%3Astore%3D%5C%22bubbleStore%5C%22%3E%5Cn%20%20%20%20%20%20%3Ctr-bubble%5Cn%20%20%20%20%20%20%20%20%3Aavatar%3D%5C%22aiAvatar%5C%22%5Cn%20%20%20%20%20%20%20%20%3Acontent%3D%5C%22mdContent%5C%22%5Cn%20%20%20%20%20%20%20%20%3Afallback-content-renderer%3D%5C%22BubbleRenderers.Markdown%5C%22%5Cn%20%20%20%20%20%20%3E%3C%2Ftr-bubble%3E%5Cn%20%20%20%20%3C%2Ftr-bubble-provider%3E%5Cn%20%20%3C%2Fdiv%3E%5Cn%3C%2Ftemplate%3E%5Cn%5Cn%3Cscript%20setup%20lang%3D%5C%22ts%5C%22%3E%5Cnimport%20%7B%20BubbleRenderers%2C%20TrBubble%2C%20TrBubbleProvider%20%7D%20from%20'%40opentiny%2Ftiny-robot'%5Cnimport%20%7B%20IconAi%20%7D%20from%20'%40opentiny%2Ftiny-robot-svgs'%5Cnimport%20%7B%20defineCustomElement%2C%20h%2C%20reactive%2C%20ref%20%7D%20from%20'vue'%5Cnimport%20SchemaCard%20from%20'.%2Fschema-card.ce.vue'%5Cn%5Cnconst%20aiAvatar%20%3D%20h(IconAi%2C%20%7B%20style%3A%20%7B%20fontSize%3A%20'32px'%20%7D%20%7D)%5Cn%5Cnconst%20bubbleStore%20%3D%20reactive(%7B%5Cn%20%20mdConfig%3A%20%7B%20html%3A%20true%20%7D%2C%5Cn%20%20dompurifyConfig%3A%20%7B%20ADD_TAGS%3A%20%5B'schema-card'%5D%2C%20ADD_ATTR%3A%20%5B'schema'%5D%20%7D%2C%5Cn%7D)%5Cn%5Cnconst%20schemaObj%20%3D%20ref(%5Cn%20%20JSON.stringify(%7B%5Cn%20%20%20%20componentName%3A%20'Page'%2C%5Cn%20%20%20%20children%3A%20%5B%5Cn%20%20%20%20%20%20%7B%20componentName%3A%20'Text'%2C%20props%3A%20%7B%20text%3A%20'%E8%BF%90%E8%A1%8C%E6%97%B6%E6%B8%B2%E6%9F%93%E5%99%A8%E6%96%87%E6%9C%AC'%20%7D%20%7D%2C%5Cn%20%20%20%20%20%20%7B%20componentName%3A%20'Button'%2C%20props%3A%20%7B%20text%3A%20'%E8%BF%90%E8%A1%8C%E6%97%B6%E6%B8%B2%E6%9F%93%E5%99%A8%E6%8C%89%E9%92%AE'%20%7D%20%7D%2C%5Cn%20%20%20%20%5D%2C%5Cn%20%20%7D)%2C%5Cn)%5Cn%5Cn%2F%2F%20%E6%B3%A8%E5%86%8C%E8%87%AA%E5%AE%9A%E4%B9%89%E5%85%83%E7%B4%A0%5Cnif%20(!customElements.get('schema-card'))%20%7B%5Cn%20%20const%20CardElement%20%3D%20defineCustomElement(SchemaCard)%5Cn%20%20customElements.define('schema-card'%2C%20CardElement)%5Cn%7D%5Cn%5Cnconst%20mdContent%20%3D%20%60%23%20Markdown%20%E6%A0%87%E9%A2%98%5Cn%5Cn**%E5%8A%A0%E7%B2%97%E6%96%87%E6%9C%AC**%5Cn%5Cn%3Cschema-card%20schema%3D'%24%7BschemaObj.value%7D'%3E%3C%2Fschema-card%3E%5Cn%60%5Cn%3C%2Fscript%3E%5Cn%22%7D%2C%22schema-card.ce.vue%22%3A%7B%22filename%22%3A%22..%2F..%2Fdemos%2Fbubble%2Fschema-card.ce.vue%22%2C%22code%22%3A%22%3Ctemplate%3E%5Cn%20%20%3Cschema-renderer%20%3Aschema%3D%5C%22schemaObj%5C%22%3E%3C%2Fschema-renderer%3E%5Cn%3C%2Ftemplate%3E%5Cn%5Cn%3Cscript%20setup%20lang%3D%5C%22ts%5C%22%3E%5Cnimport%20SchemaRenderer%20from%20'%40opentiny%2Ftiny-schema-renderer'%5Cnimport%20%7B%20computed%20%7D%20from%20'vue'%5Cn%5Cnconst%20props%20%3D%20defineProps(%7B%5Cn%20%20schema%3A%20%7B%5Cn%20%20%20%20type%3A%20String%2C%5Cn%20%20%20%20required%3A%20true%2C%5Cn%20%20%7D%2C%5Cn%7D)%5Cn%5Cnconst%20schemaObj%20%3D%20computed(()%20%3D%3E%20%7B%5Cn%20%20return%20JSON.parse(props.schema)%5Cn%7D)%5Cn%3C%2Fscript%3E%5Cn%3Cstyle%3E%5Cn%40import%20url('%40opentiny%2Fvue-theme%2Findex.css')%3B%5Cn%3C%2Fstyle%3E%5Cn%22%7D%7D%2C%22react%22%3A%7B%7D%2C%22html%22%3A%7B%7D%7D",scope:"",htmlWriteWay:"write",background:"undefined",visible:!0,onMount:e[10]||(e[10]=()=>{n.value=!1}),vueCode:s(Ee)},h({_:2},[q.value?{name:"vue",fn:i(()=>[t(s(q))]),key:"0"}:void 0]),1032,["vueCode"])]),_:1}),e[44]||(e[44]=l("h3",{id:"bubblelist-列表与分组",tabindex:"-1"},[g("BubbleList 列表与分组 "),l("a",{class:"header-anchor",href:"#bubblelist-列表与分组","aria-label":'Permalink to "BubbleList 列表与分组"'},"​")],-1)),e[45]||(e[45]=l("h4",{id:"基础列表",tabindex:"-1"},[g("基础列表 "),l("a",{class:"header-anchor",href:"#基础列表","aria-label":'Permalink to "基础列表"'},"​")],-1)),p(t(s(k),null,null,512),[[c,n.value]]),t(o,null,{default:i(()=>[t(s(b),{title:"基础消息列表",description:"使用 BubbleList 按角色配置连续的聊天消息。",locale:"",select:"vue",order:"vue,react,html",github:"",gitlab:"",theme:"",lightTheme:"",darkTheme:"",stackblitz:"%7B%22show%22%3Afalse%7D",codesandbox:"%7B%22show%22%3Afalse%7D",codeplayer:"%7B%22show%22%3Afalse%7D",playground:"%7B%22show%22%3Atrue%7D",files:"%7B%22vue%22%3A%7B%7D%2C%22react%22%3A%7B%7D%2C%22html%22%3A%7B%7D%7D",scope:"",htmlWriteWay:"write",background:"undefined",visible:!0,onMount:e[11]||(e[11]=()=>{n.value=!1}),vueCode:s(me)},h({_:2},[Z.value?{name:"vue",fn:i(()=>[t(s(Z))]),key:"0"}:void 0]),1032,["vueCode"])]),_:1}),e[46]||(e[46]=l("h4",{id:"分组策略",tabindex:"-1"},[g("分组策略 "),l("a",{class:"header-anchor",href:"#分组策略","aria-label":'Permalink to "分组策略"'},"​")],-1)),e[47]||(e[47]=l("p",null,[g("BubbleList 支持多种分组策略。分组时，连续的 "),l("code",null,"hidden"),g(" 消息会归为同一组。")],-1)),e[48]||(e[48]=l("p",null,[l("strong",null,"连续分组（consecutive）")],-1)),e[49]||(e[49]=l("p",null,"连续相同角色的消息会被合并为一组。",-1)),p(t(s(k),null,null,512),[[c,n.value]]),t(o,null,{default:i(()=>[t(s(b),{title:"连续角色分组",description:"将相邻且角色相同的消息合并为一组。",locale:"",select:"vue",order:"vue,react,html",github:"",gitlab:"",theme:"",lightTheme:"",darkTheme:"",stackblitz:"%7B%22show%22%3Afalse%7D",codesandbox:"%7B%22show%22%3Afalse%7D",codeplayer:"%7B%22show%22%3Afalse%7D",playground:"%7B%22show%22%3Atrue%7D",files:"%7B%22vue%22%3A%7B%7D%2C%22react%22%3A%7B%7D%2C%22html%22%3A%7B%7D%7D",scope:"",htmlWriteWay:"write",background:"undefined",visible:!0,onMount:e[12]||(e[12]=()=>{n.value=!1}),vueCode:s(ye)},h({_:2},[P.value?{name:"vue",fn:i(()=>[t(s(P))]),key:"0"}:void 0]),1032,["vueCode"])]),_:1}),e[50]||(e[50]=l("p",null,[l("strong",null,"自定义分组函数")],-1)),e[51]||(e[51]=l("p",null,"可以通过自定义函数实现更灵活的分组逻辑。",-1)),p(t(s(k),null,null,512),[[c,n.value]]),t(o,null,{default:i(()=>[t(s(b),{title:"自定义分组",description:"使用分组函数按应用规则组织消息。",locale:"",select:"vue",order:"vue,react,html",github:"",gitlab:"",theme:"",lightTheme:"",darkTheme:"",stackblitz:"%7B%22show%22%3Afalse%7D",codesandbox:"%7B%22show%22%3Afalse%7D",codeplayer:"%7B%22show%22%3Afalse%7D",playground:"%7B%22show%22%3Atrue%7D",files:"%7B%22vue%22%3A%7B%7D%2C%22react%22%3A%7B%7D%2C%22html%22%3A%7B%7D%7D",scope:"",htmlWriteWay:"write",background:"undefined",visible:!0,onMount:e[13]||(e[13]=()=>{n.value=!1}),vueCode:s(ge)},h({_:2},[M.value?{name:"vue",fn:i(()=>[t(s(M))]),key:"0"}:void 0]),1032,["vueCode"])]),_:1}),e[52]||(e[52]=y("",4)),p(t(s(k),null,null,512),[[c,n.value]]),t(o,null,{default:i(()=>[t(s(b),{title:"列表中的数组内容",description:"观察分组数量与 contentRenderMode 共同决定数组内容的渲染方式。",locale:"",select:"vue",order:"vue,react,html",github:"",gitlab:"",theme:"",lightTheme:"",darkTheme:"",stackblitz:"%7B%22show%22%3Afalse%7D",codesandbox:"%7B%22show%22%3Afalse%7D",codeplayer:"%7B%22show%22%3Afalse%7D",playground:"%7B%22show%22%3Atrue%7D",files:"%7B%22vue%22%3A%7B%7D%2C%22react%22%3A%7B%7D%2C%22html%22%3A%7B%7D%7D",scope:"",htmlWriteWay:"write",background:"undefined",visible:!0,onMount:e[14]||(e[14]=()=>{n.value=!1}),vueCode:s(be)},h({_:2},[W.value?{name:"vue",fn:i(()=>[t(s(W))]),key:"0"}:void 0]),1032,["vueCode"])]),_:1}),e[53]||(e[53]=l("h4",{id:"隐藏角色",tabindex:"-1"},[g("隐藏角色 "),l("a",{class:"header-anchor",href:"#隐藏角色","aria-label":'Permalink to "隐藏角色"'},"​")],-1)),e[54]||(e[54]=l("p",null,[g("角色配置中使用 "),l("code",null,"hidden"),g(" 来隐藏这个角色的所有消息")],-1)),p(t(s(k),null,null,512),[[c,n.value]]),t(o,null,{default:i(()=>[t(s(b),{title:"隐藏指定角色",description:"通过角色配置隐藏不需要展示的消息。",locale:"",select:"vue",order:"vue,react,html",github:"",gitlab:"",theme:"",lightTheme:"",darkTheme:"",stackblitz:"%7B%22show%22%3Afalse%7D",codesandbox:"%7B%22show%22%3Afalse%7D",codeplayer:"%7B%22show%22%3Afalse%7D",playground:"%7B%22show%22%3Atrue%7D",files:"%7B%22vue%22%3A%7B%7D%2C%22react%22%3A%7B%7D%2C%22html%22%3A%7B%7D%7D",scope:"",htmlWriteWay:"write",background:"undefined",visible:!0,onMount:e[15]||(e[15]=()=>{n.value=!1}),vueCode:s(ke)},h({_:2},[I.value?{name:"vue",fn:i(()=>[t(s(I))]),key:"0"}:void 0]),1032,["vueCode"])]),_:1}),e[55]||(e[55]=l("h4",{id:"自动滚动",tabindex:"-1"},[g("自动滚动 "),l("a",{class:"header-anchor",href:"#自动滚动","aria-label":'Permalink to "自动滚动"'},"​")],-1)),e[56]||(e[56]=l("p",null,[g("通过 "),l("code",null,"autoScroll"),g(" 属性启用自动跟随。BubbleList 会观察实际渲染内容的尺寸；图片、Markdown、自定义渲染器等异步内容增高时，只要仍处于跟随状态，就会继续滚动到底部。")],-1)),p(t(s(k),null,null,512),[[c,n.value]]),t(o,null,{default:i(()=>[t(s(b),{title:"消息列表自动滚动",description:"添加消息或异步加载固定的外部图片时，观察列表在接近底部时的自动跟随。",locale:"",select:"vue",order:"vue,react,html",github:"",gitlab:"",theme:"",lightTheme:"",darkTheme:"",stackblitz:"%7B%22show%22%3Afalse%7D",codesandbox:"%7B%22show%22%3Afalse%7D",codeplayer:"%7B%22show%22%3Afalse%7D",playground:"%7B%22show%22%3Atrue%7D",files:"%7B%22vue%22%3A%7B%7D%2C%22react%22%3A%7B%7D%2C%22html%22%3A%7B%7D%7D",scope:"",htmlWriteWay:"write",background:"undefined",visible:!0,onMount:e[16]||(e[16]=()=>{n.value=!1}),vueCode:s(ue)},h({_:2},[w.value?{name:"vue",fn:i(()=>[t(s(w))]),key:"0"}:void 0]),1032,["vueCode"])]),_:1}),e[57]||(e[57]=y("",23)),p(t(s(k),null,null,512),[[c,n.value]]),t(o,null,{default:i(()=>[t(s(b),{title:"Provider 渲染器配置",description:"在 BubbleProvider 中配置匹配规则，让整个组件树复用自定义渲染器。",locale:"",select:"vue",order:"vue,react,html",github:"",gitlab:"",theme:"",lightTheme:"",darkTheme:"",stackblitz:"%7B%22show%22%3Afalse%7D",codesandbox:"%7B%22show%22%3Afalse%7D",codeplayer:"%7B%22show%22%3Afalse%7D",playground:"%7B%22show%22%3Atrue%7D",files:"%7B%22vue%22%3A%7B%7D%2C%22react%22%3A%7B%7D%2C%22html%22%3A%7B%7D%7D",scope:"",htmlWriteWay:"write",background:"undefined",visible:!0,onMount:e[17]||(e[17]=()=>{n.value=!1}),vueCode:s(he)},h({_:2},[S.value?{name:"vue",fn:i(()=>[t(s(S))]),key:"0"}:void 0]),1032,["vueCode"])]),_:1}),e[58]||(e[58]=y("",4)),p(t(s(k),null,null,512),[[c,n.value]]),t(o,null,{default:i(()=>[t(s(b),{title:"Provider Attributes",description:"统一为 Box 和 Content 注入 data 属性，并与匹配规则中的 attributes 合并。",locale:"",select:"vue",order:"vue,react,html",github:"",gitlab:"",theme:"",lightTheme:"",darkTheme:"",stackblitz:"%7B%22show%22%3Afalse%7D",codesandbox:"%7B%22show%22%3Afalse%7D",codeplayer:"%7B%22show%22%3Afalse%7D",playground:"%7B%22show%22%3Atrue%7D",files:"%7B%22vue%22%3A%7B%7D%2C%22react%22%3A%7B%7D%2C%22html%22%3A%7B%7D%7D",scope:"",htmlWriteWay:"write",background:"undefined",visible:!0,onMount:e[18]||(e[18]=()=>{n.value=!1}),vueCode:s(ce)},h({_:2},[R.value?{name:"vue",fn:i(()=>[t(s(R))]),key:"0"}:void 0]),1032,["vueCode"])]),_:1}),e[59]||(e[59]=y("",9)),p(t(s(k),null,null,512),[[c,n.value]]),t(o,null,{default:i(()=>[t(s(b),{title:"错误消息",description:"显式启用内置 Error 渲染器，并重复切换消息级错误状态。",locale:"",select:"vue",order:"vue,react,html",github:"",gitlab:"",theme:"",lightTheme:"",darkTheme:"",stackblitz:"%7B%22show%22%3Afalse%7D",codesandbox:"%7B%22show%22%3Afalse%7D",codeplayer:"%7B%22show%22%3Afalse%7D",playground:"%7B%22show%22%3Atrue%7D",files:"%7B%22vue%22%3A%7B%7D%2C%22react%22%3A%7B%7D%2C%22html%22%3A%7B%7D%7D",scope:"",htmlWriteWay:"write",background:"undefined",visible:!0,onMount:e[19]||(e[19]=()=>{n.value=!1}),vueCode:s(pe)},h({_:2},[T.value?{name:"vue",fn:i(()=>[t(s(T))]),key:"0"}:void 0]),1032,["vueCode"])]),_:1}),e[60]||(e[60]=y("",2)),p(t(s(k),null,null,512),[[c,n.value]]),t(o,null,{default:i(()=>[t(s(b),{title:"推理内容渲染器",description:"使用内置 Reasoning 渲染器展示可展开的推理内容。",locale:"",select:"vue",order:"vue,react,html",github:"",gitlab:"",theme:"",lightTheme:"",darkTheme:"",stackblitz:"%7B%22show%22%3Afalse%7D",codesandbox:"%7B%22show%22%3Afalse%7D",codeplayer:"%7B%22show%22%3Afalse%7D",playground:"%7B%22show%22%3Atrue%7D",files:"%7B%22vue%22%3A%7B%7D%2C%22react%22%3A%7B%7D%2C%22html%22%3A%7B%7D%7D",scope:"",htmlWriteWay:"write",background:"undefined",visible:!0,onMount:e[20]||(e[20]=()=>{n.value=!1}),vueCode:s(re)},h({_:2},[_.value?{name:"vue",fn:i(()=>[t(s(_))]),key:"0"}:void 0]),1032,["vueCode"])]),_:1}),p(t(s(k),null,null,512),[[c,n.value]]),t(o,null,{default:i(()=>[t(s(b),{title:"工具调用渲染器",description:"使用内置 Tool 与 Tools 渲染器展示工具调用状态和结果。",locale:"",select:"vue",order:"vue,react,html",github:"",gitlab:"",theme:"",lightTheme:"",darkTheme:"",stackblitz:"%7B%22show%22%3Afalse%7D",codesandbox:"%7B%22show%22%3Afalse%7D",codeplayer:"%7B%22show%22%3Afalse%7D",playground:"%7B%22show%22%3Atrue%7D",files:"%7B%22vue%22%3A%7B%7D%2C%22react%22%3A%7B%7D%2C%22html%22%3A%7B%7D%7D",scope:"",htmlWriteWay:"write",background:"undefined",visible:!0,onMount:e[21]||(e[21]=()=>{n.value=!1}),vueCode:s(de)},h({_:2},[x.value?{name:"vue",fn:i(()=>[t(s(x))]),key:"0"}:void 0]),1032,["vueCode"])]),_:1}),e[61]||(e[61]=y("",9)),p(t(s(k),null,null,512),[[c,n.value]]),t(o,null,{default:i(()=>[t(s(b),{title:"复合内容渲染器",description:"拆分推理字段并递归渲染剩余内容，同时保留 Provider 注入的 attributes。",locale:"",select:"vue",order:"vue,react,html",github:"",gitlab:"",theme:"",lightTheme:"",darkTheme:"",stackblitz:"%7B%22show%22%3Afalse%7D",codesandbox:"%7B%22show%22%3Afalse%7D",codeplayer:"%7B%22show%22%3Afalse%7D",playground:"%7B%22show%22%3Atrue%7D",files:"%7B%22vue%22%3A%7B%22custom-composite-renderer.vue%22%3A%7B%22filename%22%3A%22..%2F..%2Fdemos%2Fbubble%2Fcustom-composite-renderer.vue%22%2C%22code%22%3A%22%3Ctemplate%3E%5Cn%20%20%3Ctr-bubble-provider%20%3Acontent-renderer-matches%3D%5C%22contentRendererMatches%5C%22%20%3Acontent-attributes%3D%5C%22contentAttributes%5C%22%3E%5Cn%20%20%20%20%3Ctr-bubble%5Cn%20%20%20%20%20%20content%3D%5C%22%E6%9C%80%E7%BB%88%E7%AD%94%E6%A1%88%EF%BC%9A1%20%2B%201%20%E5%9C%A8%E4%BA%8C%E8%BF%9B%E5%88%B6%E4%B8%AD%E7%AD%89%E4%BA%8E%2010%E3%80%82%5C%22%5Cn%20%20%20%20%20%20reasoning_content%3D%5C%22%E5%85%88%E6%8C%89%E5%8D%81%E8%BF%9B%E5%88%B6%E7%90%86%E8%A7%A3%201%20%2B%201%20%3D%202%EF%BC%8C%E5%86%8D%E6%8A%8A%202%20%E8%BD%AC%E6%88%90%E4%BA%8C%E8%BF%9B%E5%88%B6%EF%BC%8C%E7%BB%93%E6%9E%9C%E6%98%AF%2010%E3%80%82%5C%22%5Cn%20%20%20%20%20%20%3Aavatar%3D%5C%22aiAvatar%5C%22%5Cn%20%20%20%20%3E%3C%2Ftr-bubble%3E%5Cn%20%20%3C%2Ftr-bubble-provider%3E%5Cn%3C%2Ftemplate%3E%5Cn%5Cn%3Cscript%20setup%20lang%3D%5C%22ts%5C%22%3E%5Cnimport%20%7B%5Cn%20%20BubbleRendererMatchPriority%2C%5Cn%20%20type%20BubbleContentAttributesConfig%2C%5Cn%20%20type%20BubbleContentRendererMatch%2C%5Cn%20%20TrBubble%2C%5Cn%20%20TrBubbleProvider%2C%5Cn%7D%20from%20'%40opentiny%2Ftiny-robot'%5Cnimport%20%7B%20IconAi%20%7D%20from%20'%40opentiny%2Ftiny-robot-svgs'%5Cnimport%20%7B%20h%2C%20markRaw%20%7D%20from%20'vue'%5Cnimport%20RecursiveReasoningRenderer%20from%20'.%2FRecursiveReasoningRenderer.vue'%5Cn%5Cnconst%20aiAvatar%20%3D%20h(IconAi%2C%20%7B%20style%3A%20%7B%20fontSize%3A%20'32px'%20%7D%20%7D)%5Cn%5Cnconst%20contentRendererMatches%3A%20BubbleContentRendererMatch%5B%5D%20%3D%20%5B%5Cn%20%20%7B%5Cn%20%20%20%20find%3A%20(message)%20%3D%3E%20typeof%20message.reasoning_content%20%3D%3D%3D%20'string'%2C%5Cn%20%20%20%20renderer%3A%20markRaw(RecursiveReasoningRenderer)%2C%5Cn%20%20%20%20priority%3A%20BubbleRendererMatchPriority.NORMAL%20-%201%2C%5Cn%20%20%20%20attributes%3A%20%7B%20'data-renderer'%3A%20'custom-recursive-reasoning'%20%7D%2C%5Cn%20%20%7D%2C%5Cn%5D%5Cn%5Cnconst%20contentAttributes%3A%20BubbleContentAttributesConfig%20%3D%20(message%2C%20content%2C%20contentIndex)%20%3D%3E%20%7B%5Cn%20%20const%20isReasoning%20%3D%20typeof%20message.reasoning_content%20%3D%3D%3D%20'string'%20%26%26%20message.reasoning_content%5Cn%5Cn%20%20return%20%7B%5Cn%20%20%20%20'data-demo-kind'%3A%20isReasoning%20%3F%20'reasoning'%20%3A%20'content'%2C%5Cn%20%20%20%20'data-role'%3A%20message.role%20%7C%7C%20'assistant'%2C%5Cn%20%20%20%20'data-content-type'%3A%20content.type%2C%5Cn%20%20%20%20'data-content-index'%3A%20contentIndex%2C%5Cn%20%20%7D%5Cn%7D%5Cn%3C%2Fscript%3E%5Cn%22%7D%2C%22RecursiveReasoningRenderer.vue%22%3A%7B%22filename%22%3A%22..%2F..%2Fdemos%2Fbubble%2FRecursiveReasoningRenderer.vue%22%2C%22code%22%3A%22%3Cscript%20setup%20lang%3D%5C%22ts%5C%22%3E%5Cnimport%20%7B%20type%20BubbleContentRendererProps%2C%20useBubbleContentRenderer%2C%20useOmitMessageFields%20%7D%20from%20'%40opentiny%2Ftiny-robot'%5Cnimport%20%7B%20computed%20%7D%20from%20'vue'%5Cn%5CndefineOptions(%7B%5Cn%20%20inheritAttrs%3A%20false%2C%5Cn%7D)%5Cn%5Cnconst%20props%20%3D%20defineProps%3CBubbleContentRendererProps%3E()%5Cn%5Cnconst%20%7B%20restMessage%2C%20restProps%20%7D%20%3D%20useOmitMessageFields(props%2C%20%5B'reasoning_content'%5D)%5Cnconst%20renderer%20%3D%20useBubbleContentRenderer(restMessage%2C%20props.contentIndex)%5Cn%5Cnconst%20recursiveProps%20%3D%20computed(()%20%3D%3E%20(%7B%5Cn%20%20...renderer.value.attributes%2C%5Cn%20%20...restProps.value%2C%5Cn%7D))%5Cn%3C%2Fscript%3E%5Cn%5Cn%3Ctemplate%3E%5Cn%20%20%3Csection%20class%3D%5C%22custom-reasoning%5C%22%20data-type%3D%5C%22custom-reasoning%5C%22%20v-bind%3D%5C%22%24attrs%5C%22%3E%5Cn%20%20%20%20%3Cdiv%20class%3D%5C%22custom-reasoning__title%5C%22%3E%E8%87%AA%E5%AE%9A%E4%B9%89%E6%8E%A8%E7%90%86%E8%BF%87%E7%A8%8B%3C%2Fdiv%3E%5Cn%20%20%20%20%3Cp%20class%3D%5C%22custom-reasoning__content%5C%22%3E%7B%7B%20props.message.reasoning_content%20%7D%7D%3C%2Fp%3E%5Cn%20%20%3C%2Fsection%3E%5Cn%20%20%3Ccomponent%20%3Ais%3D%5C%22renderer.renderer%5C%22%20v-bind%3D%5C%22recursiveProps%5C%22%20%2F%3E%5Cn%3C%2Ftemplate%3E%5Cn%5Cn%3Cstyle%20scoped%3E%5Cn.custom-reasoning%20%7B%5Cn%20%20margin-bottom%3A%208px%3B%5Cn%20%20padding-left%3A%2010px%3B%5Cn%20%20border-left%3A%202px%20solid%20%238b5cf6%3B%5Cn%20%20color%3A%20%23666%3B%5Cn%7D%5Cn%5Cn.custom-reasoning__title%20%7B%5Cn%20%20font-size%3A%2013px%3B%5Cn%20%20font-weight%3A%20600%3B%5Cn%20%20line-height%3A%2020px%3B%5Cn%7D%5Cn%5Cn.custom-reasoning__content%20%7B%5Cn%20%20margin%3A%204px%200%200%3B%5Cn%20%20font-size%3A%2013px%3B%5Cn%20%20line-height%3A%2020px%3B%5Cn%20%20white-space%3A%20pre-wrap%3B%5Cn%7D%5Cn%3C%2Fstyle%3E%5Cn%22%7D%7D%2C%22react%22%3A%7B%7D%2C%22html%22%3A%7B%7D%7D",scope:"",htmlWriteWay:"write",background:"undefined",visible:!0,onMount:e[22]||(e[22]=()=>{n.value=!1}),vueCode:s(oe)},h({_:2},[D.value?{name:"vue",fn:i(()=>[t(s(D))]),key:"0"}:void 0]),1032,["vueCode"])]),_:1}),e[62]||(e[62]=y("",8)),p(t(s(k),null,null,512),[[c,n.value]]),t(o,null,{default:i(()=>[t(s(b),{title:"Fallback 渲染器",description:"为单个 Bubble 配置自定义 fallback Box 与 Content 渲染器。",locale:"",select:"vue",order:"vue,react,html",github:"",gitlab:"",theme:"",lightTheme:"",darkTheme:"",stackblitz:"%7B%22show%22%3Afalse%7D",codesandbox:"%7B%22show%22%3Afalse%7D",codeplayer:"%7B%22show%22%3Afalse%7D",playground:"%7B%22show%22%3Atrue%7D",files:"%7B%22vue%22%3A%7B%7D%2C%22react%22%3A%7B%7D%2C%22html%22%3A%7B%7D%7D",scope:"",htmlWriteWay:"write",background:"undefined",visible:!0,onMount:e[23]||(e[23]=()=>{n.value=!1}),vueCode:s(le)},h({_:2},[F.value?{name:"vue",fn:i(()=>[t(s(F))]),key:"0"}:void 0]),1032,["vueCode"])]),_:1}),e[63]||(e[63]=y("",19)),p(t(s(k),null,null,512),[[c,n.value]]),t(o,null,{default:i(()=>[t(s(b),{title:"状态更新与事件透传",description:"从渲染器发出 bubble-event，并由外层同步 state:update 产生的新状态。",locale:"",select:"vue",order:"vue,react,html",github:"",gitlab:"",theme:"",lightTheme:"",darkTheme:"",stackblitz:"%7B%22show%22%3Afalse%7D",codesandbox:"%7B%22show%22%3Afalse%7D",codeplayer:"%7B%22show%22%3Afalse%7D",playground:"%7B%22show%22%3Atrue%7D",files:"%7B%22vue%22%3A%7B%7D%2C%22react%22%3A%7B%7D%2C%22html%22%3A%7B%7D%7D",scope:"",htmlWriteWay:"write",background:"undefined",visible:!0,onMount:e[24]||(e[24]=()=>{n.value=!1}),vueCode:s(ie)},h({_:2},[f.value?{name:"vue",fn:i(()=>[t(s(f))]),key:"0"}:void 0]),1032,["vueCode"])]),_:1}),e[64]||(e[64]=y("",3)),p(t(s(k),null,null,512),[[c,n.value]]),t(o,null,{default:i(()=>[t(s(b),{title:"确认工具调用",description:"工具等待执行时，用户可以允许或拒绝本次调用。",locale:"",select:"vue",order:"vue,react,html",github:"",gitlab:"",theme:"",lightTheme:"",darkTheme:"",stackblitz:"%7B%22show%22%3Afalse%7D",codesandbox:"%7B%22show%22%3Afalse%7D",codeplayer:"%7B%22show%22%3Afalse%7D",playground:"%7B%22show%22%3Atrue%7D",files:"%7B%22vue%22%3A%7B%7D%2C%22react%22%3A%7B%7D%2C%22html%22%3A%7B%7D%7D",scope:"",htmlWriteWay:"write",background:"undefined",visible:!0,onMount:e[25]||(e[25]=()=>{n.value=!1}),vueCode:s(ae)},h({_:2},[A.value?{name:"vue",fn:i(()=>[t(s(A))]),key:"0"}:void 0]),1032,["vueCode"])]),_:1}),e[65]||(e[65]=y("",19)),p(t(s(k),null,null,512),[[c,n.value]]),t(o,null,{default:i(()=>[t(s(b),{title:"单选或自定义回答",description:"选择预发布或生产环境，也可以输入其他发布环境。",locale:"",select:"vue",order:"vue,react,html",github:"",gitlab:"",theme:"",lightTheme:"",darkTheme:"",stackblitz:"%7B%22show%22%3Afalse%7D",codesandbox:"%7B%22show%22%3Afalse%7D",codeplayer:"%7B%22show%22%3Afalse%7D",playground:"%7B%22show%22%3Atrue%7D",files:"%7B%22vue%22%3A%7B%7D%2C%22react%22%3A%7B%7D%2C%22html%22%3A%7B%7D%7D",scope:"",htmlWriteWay:"write",background:"undefined",visible:!0,onMount:e[26]||(e[26]=()=>{n.value=!1}),vueCode:s(ne)},h({_:2},[B.value?{name:"vue",fn:i(()=>[t(s(B))]),key:"0"}:void 0]),1032,["vueCode"])]),_:1}),e[66]||(e[66]=l("h5",{id:"场景二-多选",tabindex:"-1"},[g("场景二：多选 "),l("a",{class:"header-anchor",href:"#场景二-多选","aria-label":'Permalink to "场景二：多选"'},"​")],-1)),e[67]||(e[67]=l("p",null,[g("设置 "),l("code",null,"multiSelect: true"),g(" 后，用户可以同时选择多个候选项。本例用于选择发布涉及的服务。")],-1)),p(t(s(k),null,null,512),[[c,n.value]]),t(o,null,{default:i(()=>[t(s(b),{title:"多选服务",description:"一次选择本次发布涉及的多个服务。",locale:"",select:"vue",order:"vue,react,html",github:"",gitlab:"",theme:"",lightTheme:"",darkTheme:"",stackblitz:"%7B%22show%22%3Afalse%7D",codesandbox:"%7B%22show%22%3Afalse%7D",codeplayer:"%7B%22show%22%3Afalse%7D",playground:"%7B%22show%22%3Atrue%7D",files:"%7B%22vue%22%3A%7B%7D%2C%22react%22%3A%7B%7D%2C%22html%22%3A%7B%7D%7D",scope:"",htmlWriteWay:"write",background:"undefined",visible:!0,onMount:e[27]||(e[27]=()=>{n.value=!1}),vueCode:s(se)},h({_:2},[v.value?{name:"vue",fn:i(()=>[t(s(v))]),key:"0"}:void 0]),1032,["vueCode"])]),_:1}),e[68]||(e[68]=l("h5",{id:"场景三-多步骤问答",tabindex:"-1"},[g("场景三：多步骤问答 "),l("a",{class:"header-anchor",href:"#场景三-多步骤问答","aria-label":'Permalink to "场景三：多步骤问答"'},"​")],-1)),e[69]||(e[69]=l("p",null,[g("一组彼此独立的问题可以同时包含自由文本和确认题。确认题使用单选选项表达，答案会以选中的标签返回。可通过 "),l("code",null,"summary"),g(" 设置步骤条短标题，"),l("code",null,"question"),g(" 用于展示完整问题描述。")],-1)),p(t(s(k),null,null,512),[[c,n.value]]),t(o,null,{default:i(()=>[t(s(b),{title:"文本说明与巡检确认",description:"填写变更说明，并选择发布后是否需要巡检摘要。",locale:"",select:"vue",order:"vue,react,html",github:"",gitlab:"",theme:"",lightTheme:"",darkTheme:"",stackblitz:"%7B%22show%22%3Afalse%7D",codesandbox:"%7B%22show%22%3Afalse%7D",codeplayer:"%7B%22show%22%3Afalse%7D",playground:"%7B%22show%22%3Atrue%7D",files:"%7B%22vue%22%3A%7B%7D%2C%22react%22%3A%7B%7D%2C%22html%22%3A%7B%7D%7D",scope:"",htmlWriteWay:"write",background:"undefined",visible:!0,onMount:e[28]||(e[28]=()=>{n.value=!1}),vueCode:s(te)},h({_:2},[C.value?{name:"vue",fn:i(()=>[t(s(C))]),key:"0"}:void 0]),1032,["vueCode"])]),_:1}),e[70]||(e[70]=y("",4)),p(t(s(k),null,null,512),[[c,n.value]]),t(o,null,{default:i(()=>[t(s(b),{title:"接入 Kit 与提前提交",description:"真实模拟工具调用暂停、提前结束 AskUser、恢复工具和模型后续回复。",locale:"",select:"vue",order:"vue,react,html",github:"",gitlab:"",theme:"",lightTheme:"",darkTheme:"",stackblitz:"%7B%22show%22%3Afalse%7D",codesandbox:"%7B%22show%22%3Afalse%7D",codeplayer:"%7B%22show%22%3Afalse%7D",playground:"%7B%22show%22%3Atrue%7D",files:"%7B%22vue%22%3A%7B%22ask-user-kit.vue%22%3A%7B%22filename%22%3A%22..%2F..%2Fdemos%2Fbubble%2Fask-user-kit.vue%22%2C%22code%22%3A%22%3Ctemplate%3E%5Cn%20%20%3Cdiv%20class%3D%5C%22ask-user-kit-demo%5C%22%3E%5Cn%20%20%20%20%3Cdiv%20class%3D%5C%22ask-user-kit-demo__controls%5C%22%3E%5Cn%20%20%20%20%20%20%3CTinyButton%20%3Adisabled%3D%5C%22!canStartTurn%5C%22%20%40click%3D%5C%22startTurn%5C%22%3E%5Cn%20%20%20%20%20%20%20%20%7B%7B%20canStartTurn%20%3F%20(requestState%20%3D%3D%3D%20'completed'%20%3F%20'%E5%86%8D%E6%AC%A1%E5%8F%91%E8%B5%B7%20AskUser'%20%3A%20'%E5%8F%91%E8%B5%B7%20AskUser')%20%3A%20'%E7%AD%89%E5%BE%85%E5%9B%9E%E7%AD%94%E4%B8%AD'%20%7D%7D%5Cn%20%20%20%20%20%20%3C%2FTinyButton%3E%5Cn%20%20%20%20%20%20%3Cspan%20class%3D%5C%22ask-user-kit-demo__status%5C%22%20role%3D%5C%22status%5C%22%20aria-live%3D%5C%22polite%5C%22%3E%7B%7B%20statusText%20%7D%7D%3C%2Fspan%3E%5Cn%20%20%20%20%3C%2Fdiv%3E%5Cn%5Cn%20%20%20%20%3Cp%20v-if%3D%5C%22errorMessage%5C%22%20class%3D%5C%22ask-user-kit-demo__error%5C%22%20role%3D%5C%22alert%5C%22%3E%7B%7B%20errorMessage%20%7D%7D%3C%2Fp%3E%5Cn%5Cn%20%20%20%20%3Cdiv%20class%3D%5C%22ask-user-kit-demo__messages%5C%22%3E%5Cn%20%20%20%20%20%20%3CTrBubbleList%5Cn%20%20%20%20%20%20%20%20%3Amessages%3D%5C%22messages%5C%22%5Cn%20%20%20%20%20%20%20%20%3Aauto-scroll%3D%5C%22true%5C%22%5Cn%20%20%20%20%20%20%20%20%40state-change%3D%5C%22askUserRuntime.handleStateChange%5C%22%5Cn%20%20%20%20%20%20%20%20%40bubble-event%3D%5C%22askUserRuntime.handleBubbleEvent%5C%22%5Cn%20%20%20%20%20%20%2F%3E%5Cn%20%20%20%20%3C%2Fdiv%3E%5Cn%20%20%3C%2Fdiv%3E%5Cn%3C%2Ftemplate%3E%5Cn%5Cn%3Cscript%20setup%20lang%3D%5C%22ts%5C%22%3E%5Cnimport%20%7B%20TrBubbleList%20%7D%20from%20'%40opentiny%2Ftiny-robot'%5Cnimport%20%7B%20TinyButton%20%7D%20from%20'%40opentiny%2Fvue'%5Cnimport%20%7B%20onMounted%20%7D%20from%20'vue'%5Cnimport%20%7B%20useAskUserKitDemo%20%7D%20from%20'.%2Fask-user-kit'%5Cn%5Cnconst%20%7B%20askUserRuntime%2C%20canStartTurn%2C%20errorMessage%2C%20messages%2C%20requestState%2C%20startTurn%2C%20statusText%20%7D%20%3D%5Cn%20%20useAskUserKitDemo()%5Cn%5CnonMounted(()%20%3D%3E%20%7B%5Cn%20%20void%20startTurn()%5Cn%7D)%5Cn%3C%2Fscript%3E%5Cn%5Cn%3Cstyle%20scoped%3E%5Cn.ask-user-kit-demo%20%7B%5Cn%20%20display%3A%20flex%3B%5Cn%20%20flex-direction%3A%20column%3B%5Cn%20%20gap%3A%2012px%3B%5Cn%7D%5Cn%5Cn.ask-user-kit-demo__controls%20%7B%5Cn%20%20display%3A%20flex%3B%5Cn%20%20align-items%3A%20center%3B%5Cn%20%20gap%3A%2012px%3B%5Cn%7D%5Cn%5Cn.ask-user-kit-demo__status%20%7B%5Cn%20%20color%3A%20%23666%3B%5Cn%20%20font-size%3A%2013px%3B%5Cn%7D%5Cn%5Cn.ask-user-kit-demo__error%20%7B%5Cn%20%20margin%3A%200%3B%5Cn%20%20color%3A%20%23c00%3B%5Cn%7D%5Cn%5Cn.ask-user-kit-demo__messages%20%7B%5Cn%20%20height%3A%20clamp(320px%2C%2065vh%2C%20520px)%3B%5Cn%20%20overflow%3A%20hidden%3B%5Cn%20%20border%3A%201px%20solid%20%23d9d9d9%3B%5Cn%20%20border-radius%3A%206px%3B%5Cn%7D%5Cn%5Cn.ask-user-kit-demo__messages%20%3Adeep(.tr-bubble-list)%20%7B%5Cn%20%20height%3A%20100%25%3B%5Cn%7D%5Cn%3C%2Fstyle%3E%5Cn%22%7D%2C%22ask-user-kit.ts%22%3A%7B%22filename%22%3A%22..%2F..%2Fdemos%2Fbubble%2Fask-user-kit.ts%22%2C%22code%22%3A%22import%20%7B%20toolPlugin%2C%20useAskUserRuntime%2C%20useMessage%20%7D%20from%20'%40opentiny%2Ftiny-robot-kit'%5Cnimport%20type%20%7B%20ChatCompletion%2C%20MessageRequestBody%2C%20Tool%20%7D%20from%20'%40opentiny%2Ftiny-robot-kit'%5Cnimport%20%7B%20computed%2C%20ref%20%7D%20from%20'vue'%5Cn%5Cnlet%20callSequence%20%3D%200%5Cnlet%20responseSequence%20%3D%200%5Cn%5Cnconst%20createCompletion%20%3D%20(%5Cn%20%20message%3A%20NonNullable%3CChatCompletion%5B'choices'%5D%5Bnumber%5D%5B'message'%5D%3E%2C%5Cn%20%20finishReason%3A%20'stop'%20%7C%20'tool_calls'%2C%5Cn)%3A%20ChatCompletion%20%3D%3E%20(%7B%5Cn%20%20id%3A%20%60ask-user-kit-response-%24%7B%2B%2BresponseSequence%7D%60%2C%5Cn%20%20object%3A%20'chat.completion'%2C%5Cn%20%20created%3A%20responseSequence%2C%5Cn%20%20model%3A%20'ask-user-demo-mock'%2C%5Cn%20%20system_fingerprint%3A%20null%2C%5Cn%20%20choices%3A%20%5B%5Cn%20%20%20%20%7B%5Cn%20%20%20%20%20%20index%3A%200%2C%5Cn%20%20%20%20%20%20message%2C%5Cn%20%20%20%20%20%20delta%3A%20undefined%2C%5Cn%20%20%20%20%20%20finish_reason%3A%20finishReason%2C%5Cn%20%20%20%20%20%20logprobs%3A%20null%2C%5Cn%20%20%20%20%7D%2C%5Cn%20%20%5D%2C%5Cn%7D)%5Cn%5Cnconst%20responseProvider%20%3D%20async%20(requestBody%3A%20MessageRequestBody%2C%20abortSignal%3A%20AbortSignal)%3A%20Promise%3CChatCompletion%3E%20%3D%3E%20%7B%5Cn%20%20await%20new%20Promise((resolve)%20%3D%3E%20setTimeout(resolve%2C%20350))%5Cn%5Cn%20%20if%20(abortSignal.aborted)%20%7B%5Cn%20%20%20%20throw%20new%20DOMException('The%20request%20was%20aborted.'%2C%20'AbortError')%5Cn%20%20%7D%5Cn%5Cn%20%20const%20latestMessage%20%3D%20requestBody.messages.at(-1)%5Cn%20%20if%20(latestMessage%3F.role%20%3D%3D%3D%20'tool')%20%7B%5Cn%20%20%20%20return%20createCompletion(%5Cn%20%20%20%20%20%20%7B%5Cn%20%20%20%20%20%20%20%20role%3A%20'assistant'%2C%5Cn%20%20%20%20%20%20%20%20content%3A%20%60AskUser%20%E5%B7%A5%E5%85%B7%E5%B7%B2%E6%81%A2%E5%A4%8D%EF%BC%8C%E6%A8%A1%E5%9E%8B%E6%94%B6%E5%88%B0%E7%9A%84%E7%BB%93%E6%9E%84%E5%8C%96%E7%AD%94%E6%A1%88%E5%A6%82%E4%B8%8B%EF%BC%9A%5C%5Cn%5C%5Cn%24%7BString(latestMessage.content%20%3F%3F%20'%7B%7D')%7D%60%2C%5Cn%20%20%20%20%20%20%7D%2C%5Cn%20%20%20%20%20%20'stop'%2C%5Cn%20%20%20%20)%5Cn%20%20%7D%5Cn%5Cn%20%20return%20createCompletion(%5Cn%20%20%20%20%7B%5Cn%20%20%20%20%20%20role%3A%20'assistant'%2C%5Cn%20%20%20%20%20%20content%3A%20''%2C%5Cn%20%20%20%20%20%20tool_calls%3A%20%5B%5Cn%20%20%20%20%20%20%20%20%7B%5Cn%20%20%20%20%20%20%20%20%20%20id%3A%20%60call-ask-user-demo-%24%7B%2B%2BcallSequence%7D%60%2C%5Cn%20%20%20%20%20%20%20%20%20%20index%3A%200%2C%5Cn%20%20%20%20%20%20%20%20%20%20type%3A%20'function'%2C%5Cn%20%20%20%20%20%20%20%20%20%20function%3A%20%7B%5Cn%20%20%20%20%20%20%20%20%20%20%20%20name%3A%20'ask_user'%2C%5Cn%20%20%20%20%20%20%20%20%20%20%20%20arguments%3A%20JSON.stringify(%7B%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20heading%3A%20'%E7%94%9F%E4%BA%A7%E5%8F%91%E5%B8%83%E7%A1%AE%E8%AE%A4'%2C%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20questions%3A%20%5B%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%7B%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20id%3A%20'environment'%2C%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20summary%3A%20'%E5%8F%91%E5%B8%83%E7%8E%AF%E5%A2%83'%2C%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20question%3A%20'%E6%9C%AC%E6%AC%A1%E5%8F%98%E6%9B%B4%E5%8F%91%E5%B8%83%E5%88%B0%E5%93%AA%E4%B8%AA%E7%8E%AF%E5%A2%83%EF%BC%9F'%2C%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20options%3A%20%5B%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%7B%20label%3A%20'%E9%A2%84%E5%8F%91%E5%B8%83%E7%8E%AF%E5%A2%83'%2C%20description%3A%20'%E5%85%88%E5%AE%8C%E6%88%90%E9%AA%8C%E8%AF%81'%20%7D%2C%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%7B%20label%3A%20'%E7%94%9F%E4%BA%A7%E7%8E%AF%E5%A2%83'%2C%20description%3A%20'%E7%9B%B4%E6%8E%A5%E9%9D%A2%E5%90%91%E7%BA%BF%E4%B8%8A%E7%94%A8%E6%88%B7'%20%7D%2C%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%5D%2C%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20multiSelect%3A%20false%2C%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20allowCustom%3A%20true%2C%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%7D%2C%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%7B%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20id%3A%20'services'%2C%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20summary%3A%20'%E6%B6%89%E5%8F%8A%E6%9C%8D%E5%8A%A1'%2C%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20question%3A%20'%E6%9C%AC%E6%AC%A1%E5%8F%91%E5%B8%83%E6%B6%89%E5%8F%8A%E5%93%AA%E4%BA%9B%E6%9C%8D%E5%8A%A1%EF%BC%9F'%2C%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20options%3A%20%5B%7B%20label%3A%20'%E8%AE%A2%E5%8D%95%E6%9C%8D%E5%8A%A1'%20%7D%2C%20%7B%20label%3A%20'%E5%BA%93%E5%AD%98%E6%9C%8D%E5%8A%A1'%20%7D%2C%20%7B%20label%3A%20'%E6%94%AF%E4%BB%98%E6%9C%8D%E5%8A%A1'%20%7D%5D%2C%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20multiSelect%3A%20true%2C%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20allowCustom%3A%20true%2C%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%7D%2C%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%7B%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20id%3A%20'changeSummary'%2C%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20summary%3A%20'%E5%8F%98%E6%9B%B4%E8%AF%B4%E6%98%8E'%2C%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20question%3A%20'%E8%AF%B7%E7%AE%80%E8%A6%81%E8%AF%B4%E6%98%8E%E6%9C%AC%E6%AC%A1%E5%8F%98%E6%9B%B4%E5%86%85%E5%AE%B9%E3%80%82'%2C%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%7D%2C%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%7B%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20id%3A%20'confirmDeploy'%2C%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20summary%3A%20'%E5%B7%A1%E6%A3%80%E6%91%98%E8%A6%81'%2C%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20question%3A%20'%E5%8F%91%E5%B8%83%E5%90%8E%E6%98%AF%E5%90%A6%E9%9C%80%E8%A6%81%E6%94%B6%E5%88%B0%E5%B7%A1%E6%A3%80%E6%91%98%E8%A6%81%EF%BC%9F'%2C%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20options%3A%20%5B%7B%20label%3A%20'%E9%9C%80%E8%A6%81'%20%7D%2C%20%7B%20label%3A%20'%E4%B8%8D%E9%9C%80%E8%A6%81'%20%7D%5D%2C%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20multiSelect%3A%20false%2C%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20allowCustom%3A%20false%2C%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%7D%2C%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20%5D%2C%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%7D)%2C%5Cn%20%20%20%20%20%20%20%20%20%20%7D%2C%5Cn%20%20%20%20%20%20%20%20%7D%2C%5Cn%20%20%20%20%20%20%5D%2C%5Cn%20%20%20%20%7D%2C%5Cn%20%20%20%20'tool_calls'%2C%5Cn%20%20)%5Cn%7D%5Cn%5Cnconst%20getTools%20%3D%20async%20()%3A%20Promise%3CTool%5B%5D%3E%20%3D%3E%20%5B%5D%5Cn%5Cnexport%20const%20useAskUserKitDemo%20%3D%20()%20%3D%3E%20%7B%5Cn%20%20const%20message%20%3D%20useMessage(%7B%5Cn%20%20%20%20initialMessages%3A%20%5B%5Cn%20%20%20%20%20%20%7B%5Cn%20%20%20%20%20%20%20%20role%3A%20'assistant'%2C%5Cn%20%20%20%20%20%20%20%20content%3A%5Cn%20%20%20%20%20%20%20%20%20%20'%E6%AD%A4%E7%A4%BA%E4%BE%8B%E4%BC%9A%E9%80%9A%E8%BF%87%20Kit%20%E5%8F%91%E8%B5%B7%20AskUser%20%E5%B7%A5%E5%85%B7%E8%B0%83%E7%94%A8%E3%80%82%E8%AF%B7%E5%A1%AB%E5%86%99%E5%8F%91%E5%B8%83%E7%8E%AF%E5%A2%83%E5%92%8C%E6%B6%89%E5%8F%8A%E6%9C%8D%E5%8A%A1%EF%BC%8C%E5%86%8D%E5%9C%A8%E2%80%9C%E5%8F%98%E6%9B%B4%E8%AF%B4%E6%98%8E%E2%80%9D%E6%AD%A5%E9%AA%A4%E7%82%B9%E5%87%BB%E2%80%9C%E8%B7%B3%E8%BF%87%E2%80%9D%EF%BC%8C%E8%A7%82%E5%AF%9F%E5%B7%A5%E5%85%B7%E7%BB%93%E6%9E%9C%E4%BF%9D%E7%95%99%E5%B7%B2%E5%A1%AB%E7%AD%94%E6%A1%88%E5%B9%B6%E5%B0%86%E6%9C%AA%E5%A1%AB%E9%97%AE%E9%A2%98%E6%A0%87%E8%AE%B0%E4%B8%BA%20skipped%E3%80%82'%2C%5Cn%20%20%20%20%20%20%7D%2C%5Cn%20%20%20%20%5D%2C%5Cn%20%20%20%20responseProvider%2C%5Cn%20%20%20%20plugins%3A%20%5B%5Cn%20%20%20%20%20%20toolPlugin(%7B%5Cn%20%20%20%20%20%20%20%20askUser%3A%20true%2C%5Cn%20%20%20%20%20%20%20%20getTools%2C%5Cn%20%20%20%20%20%20%20%20callTool%3A%20async%20()%20%3D%3E%20'%E6%99%AE%E9%80%9A%E5%B7%A5%E5%85%B7%E7%BB%93%E6%9E%9C'%2C%5Cn%20%20%20%20%20%20%20%20persistPausedTurn%3A%20false%2C%5Cn%20%20%20%20%20%20%7D)%2C%5Cn%20%20%20%20%5D%2C%5Cn%20%20%7D)%5Cn%5Cn%20%20const%20askUserRuntime%20%3D%20useAskUserRuntime(message)%5Cn%20%20const%20%7B%20canStartTurn%2C%20isPaused%2C%20messages%2C%20requestState%2C%20sendMessage%20%7D%20%3D%20message%5Cn%20%20const%20errorMessage%20%3D%20ref('')%5Cn%5Cn%20%20const%20statusText%20%3D%20computed(()%20%3D%3E%20%7B%5Cn%20%20%20%20if%20(errorMessage.value%20%7C%7C%20requestState.value%20%3D%3D%3D%20'error')%20%7B%5Cn%20%20%20%20%20%20return%20'%E6%BC%94%E7%A4%BA%E5%A4%B1%E8%B4%A5%EF%BC%8C%E5%8F%AF%E9%87%8D%E6%96%B0%E5%8F%91%E8%B5%B7'%5Cn%20%20%20%20%7D%5Cn%20%20%20%20if%20(isPaused.value%20%7C%7C%20requestState.value%20%3D%3D%3D%20'paused')%20%7B%5Cn%20%20%20%20%20%20return%20'AskUser%20%E5%B7%A5%E5%85%B7%E5%B7%B2%E6%9A%82%E5%81%9C%EF%BC%8C%E7%AD%89%E5%BE%85%E8%A1%A8%E5%8D%95%E6%8F%90%E4%BA%A4'%5Cn%20%20%20%20%7D%5Cn%20%20%20%20if%20(requestState.value%20%3D%3D%3D%20'processing')%20%7B%5Cn%20%20%20%20%20%20return%20'Kit%20%E6%AD%A3%E5%9C%A8%E5%A4%84%E7%90%86%E8%AF%B7%E6%B1%82'%5Cn%20%20%20%20%7D%5Cn%20%20%20%20if%20(requestState.value%20%3D%3D%3D%20'completed')%20%7B%5Cn%20%20%20%20%20%20return%20'%E5%9B%9E%E7%AD%94%E5%B7%B2%E8%BF%94%E5%9B%9E%E7%BB%99%E6%A8%A1%E5%9E%8B%EF%BC%8C%E5%8F%AF%E5%86%8D%E6%AC%A1%E5%8F%91%E8%B5%B7'%5Cn%20%20%20%20%7D%5Cn%20%20%20%20return%20'%E5%87%86%E5%A4%87%E5%8F%91%E8%B5%B7%20AskUser%20%E5%B7%A5%E5%85%B7%E8%B0%83%E7%94%A8'%5Cn%20%20%7D)%5Cn%5Cn%20%20const%20startTurn%20%3D%20async%20()%20%3D%3E%20%7B%5Cn%20%20%20%20if%20(!canStartTurn.value)%20%7B%5Cn%20%20%20%20%20%20return%5Cn%20%20%20%20%7D%5Cn%5Cn%20%20%20%20errorMessage.value%20%3D%20''%5Cn%20%20%20%20try%20%7B%5Cn%20%20%20%20%20%20await%20sendMessage('%E8%AF%B7%E6%94%B6%E9%9B%86%E5%8F%91%E5%B8%83%E7%8E%AF%E5%A2%83%E3%80%81%E6%B6%89%E5%8F%8A%E6%9C%8D%E5%8A%A1%E3%80%81%E5%8F%AF%E9%80%89%E7%9A%84%E5%8F%98%E6%9B%B4%E8%AF%B4%E6%98%8E%EF%BC%8C%E4%BB%A5%E5%8F%8A%E5%8F%91%E5%B8%83%E5%90%8E%E6%98%AF%E5%90%A6%E9%9C%80%E8%A6%81%E5%B7%A1%E6%A3%80%E6%91%98%E8%A6%81%E3%80%82')%5Cn%20%20%20%20%7D%20catch%20(error)%20%7B%5Cn%20%20%20%20%20%20errorMessage.value%20%3D%20%60%E6%BC%94%E7%A4%BA%E5%A4%B1%E8%B4%A5%EF%BC%9A%24%7Berror%20instanceof%20Error%20%3F%20error.message%20%3A%20String(error)%7D%60%5Cn%20%20%20%20%7D%5Cn%20%20%7D%5Cn%5Cn%20%20return%20%7B%5Cn%20%20%20%20askUserRuntime%2C%5Cn%20%20%20%20canStartTurn%2C%5Cn%20%20%20%20errorMessage%2C%5Cn%20%20%20%20messages%2C%5Cn%20%20%20%20requestState%2C%5Cn%20%20%20%20startTurn%2C%5Cn%20%20%20%20statusText%2C%5Cn%20%20%7D%5Cn%7D%5Cn%22%7D%7D%2C%22react%22%3A%7B%7D%2C%22html%22%3A%7B%7D%7D",scope:"",htmlWriteWay:"write",background:"undefined",visible:!0,onMount:e[29]||(e[29]=()=>{n.value=!1}),vueCode:s(ee)},h({_:2},[E.value?{name:"vue",fn:i(()=>[t(s(E))]),key:"0"}:void 0]),1032,["vueCode"])]),_:1}),e[71]||(e[71]=y("",2)),p(t(s(k),null,null,512),[[c,n.value]]),t(o,null,{default:i(()=>[t(s(b),{title:"单击选择操作",description:"",locale:"",select:"vue",order:"vue,react,html",github:"",gitlab:"",theme:"",lightTheme:"",darkTheme:"",stackblitz:"%7B%22show%22%3Afalse%7D",codesandbox:"%7B%22show%22%3Afalse%7D",codeplayer:"%7B%22show%22%3Afalse%7D",playground:"%7B%22show%22%3Atrue%7D",files:"%7B%22vue%22%3A%7B%7D%2C%22react%22%3A%7B%7D%2C%22html%22%3A%7B%7D%7D",scope:"",htmlWriteWay:"write",background:"undefined",visible:!0,onMount:e[30]||(e[30]=()=>{n.value=!1}),vueCode:s(K)},h({_:2},[m.value?{name:"vue",fn:i(()=>[t(s(m))]),key:"0"}:void 0]),1032,["vueCode"])]),_:1}),e[72]||(e[72]=y("",97))])}}});export{We as __pageData,Me as default};
