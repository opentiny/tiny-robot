<script setup lang="ts">
import { ref } from 'vue'
import { Bubble, BubbleList, BubbleProvider, type BubbleMessage } from '@opentiny/tiny-robot'

const props = withDefaults(
  defineProps<{
    askUserCount?: number
    inList?: boolean
    malformedAskUser?: boolean
    toolCallStatus?: string
    withResolvedAskUserContent?: boolean
    withContentAttributes?: boolean
    withOrdinaryTool?: boolean
    content?: BubbleMessage['content']
  }>(),
  {
    askUserCount: 1,
    inList: false,
    malformedAskUser: false,
    toolCallStatus: undefined,
    withResolvedAskUserContent: false,
    withContentAttributes: false,
    withOrdinaryTool: false,
    content: undefined,
  },
)

const toolCalls = [
  ...Array.from({ length: props.askUserCount }, (_, index) => ({
    id: `call-ask-user-tool-call-test-${index + 1}`,
    type: 'function',
    function: {
      name: 'ask_user',
      arguments:
        props.malformedAskUser && index === 0
          ? JSON.stringify({
              heading: '工具调用问题',
              questions: [
                {
                  id: `environment-${index + 1}`,
                  question: '选择发布环境',
                  unsupported: true,
                  options: [{ label: '预发布' }, { label: '生产' }],
                  multiSelect: false,
                  allowCustom: false,
                },
              ],
            })
          : JSON.stringify({
              heading: index === 0 ? '工具调用问题' : `工具调用问题 ${index + 1}`,
              questions: [
                {
                  id: `environment-${index + 1}`,
                  question: '选择发布环境',
                  options: [{ label: '预发布' }, { label: '生产' }],
                  multiSelect: false,
                  allowCustom: false,
                },
              ],
            }),
    },
  })),
  ...(props.withOrdinaryTool
    ? [
        {
          id: 'call-send-email-test',
          type: 'function',
          function: { name: 'send_email', arguments: JSON.stringify({ to: 'team@example.com' }) },
        },
      ]
    : []),
]

const askUserContent = {
  type: 'ask_user',
  id: toolCalls[0].id,
  heading: '工具调用问题',
  questions: [
    {
      id: 'environment-1',
      question: '选择发布环境',
      options: [{ label: '预发布' }, { label: '生产' }],
      multiSelect: false,
      allowCustom: false,
    },
  ],
}

const lastEvent = ref()
const state: Record<string, unknown> = {}
if (props.toolCallStatus) {
  state.toolCall = Object.fromEntries(
    toolCalls.map((toolCall) => [
      toolCall.id,
      { status: props.toolCallStatus, open: toolCall.function.name === 'send_email' },
    ]),
  )
}
if (props.toolCallStatus === 'awaiting-approval' && props.askUserCount === 1) {
  state.askUserRuntime = { toolCallId: toolCalls[0].id }
  state.askUser = { status: 'active', currentStep: 0, answers: {}, completedStepIds: [] }
}
if (props.withResolvedAskUserContent) {
  state.askUserRuntime = { toolCallId: toolCalls[0].id }
  state.askUser = { status: 'active', currentStep: 0, answers: {}, completedStepIds: [] }
}

const message = ref<BubbleMessage>({
  role: 'assistant',
  content: props.withResolvedAskUserContent ? [askUserContent] : props.content,
  tool_calls: toolCalls,
  state,
})

const handleStateChange = (payload: { key: string; value: unknown }) => {
  message.value.state = { ...message.value.state, [payload.key]: payload.value }
}

const handleListStateChange = (payload: { key: string; value: unknown }) => {
  handleStateChange(payload)
}
</script>

<template>
  <BubbleProvider
    :content-attributes="props.withContentAttributes ? { 'data-testid': 'synthetic-ask-user' } : undefined"
  >
    <div>
      <BubbleList
        v-if="props.inList"
        data-testid="ask-user-tool-call-list"
        :messages="[message]"
        @state-change="handleListStateChange"
      />
      <Bubble
        v-else
        data-testid="ask-user-tool-call-bubble"
        v-bind="message"
        @bubble-event="lastEvent = $event"
        @state-change="handleStateChange"
      />
      <output data-testid="tool-event">{{ JSON.stringify(lastEvent) }}</output>
    </div>
  </BubbleProvider>
</template>
