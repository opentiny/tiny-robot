import { h, ref, type App, type Component } from 'vue'
import {
  Bubble,
  TrBubble,
  BubbleList,
  TrBubbleList,
  BubbleProvider,
  TrBubbleProvider,
  BubbleRendererMatchPriority,
  BubbleRenderers,
  getBubbleMessageGroups,
  useAutoScroll,
  useBubbleBoxRenderer,
  useBubbleContentRenderer,
  useBubbleErrorRenderer,
  useBubbleEventFn,
  useBubbleStateChangeFn,
  useAskUser,
  useToolCall,
  useMessageContent,
  useOmitMessageFields,
  type AskUserContent,
  type AskUserStateValue,
  type BubbleMessage,
  type BubbleEvent,
  type BubbleMessageGroup,
  type BubbleContentRendererProps,
  type BubbleListProps,
  type BubbleProps,
  type BubbleProviderProps,
  type BubbleSlots,
  type BubbleListSlots,
  type UseAutoScrollReturn,
} from '@opentiny/tiny-robot'

declare const app: App
const aliases: [typeof Bubble, typeof BubbleList, typeof BubbleProvider] = [TrBubble, TrBubbleList, TrBubbleProvider]
aliases.forEach((component) => component.install(app))
const question: AskUserContent = { type: 'ask_user', questions: [{ id: 'name', question: 'Name?' }] }
const state: AskUserStateValue = { status: 'active', currentStep: 0, answers: {}, completedStepIds: [] }
const message: BubbleMessage<AskUserContent[], { askUser: AskUserStateValue }> = {
  role: 'assistant',
  content: [question],
  state: { askUser: state },
}
const props: BubbleProps = { ...message, contentRenderMode: 'split', contentResolver: (m) => m.content }
const list: BubbleListProps = {
  messages: [message],
  roleConfigs: { assistant: { placement: 'start' } },
  groupStrategy: (messages) => [{ role: 'assistant', messages, messageIndexes: [0] }],
}
const groups: BubbleMessageGroup[] = getBubbleMessageGroups(
  list.messages,
  list.groupStrategy,
  list.dividerRole,
  list.roleConfigs,
)
const provider: BubbleProviderProps = {
  boxRendererMatches: [
    {
      find: (messages, item, index, context) =>
        messages.length === 1 && index === 0 && item?.type === 'text' && context.contentRenderMode === 'single',
      renderer: BubbleRenderers.Box,
    },
  ],
  contentRendererMatches: [
    {
      find: (_, item, index, context) => index === 0 && item.type === 'text' && !!context?.resolvedMessageContent,
      priority: BubbleRendererMatchPriority.CONTENT,
      renderer: BubbleRenderers.Markdown,
    },
  ],
  fallbackContentRenderer: BubbleRenderers.Text,
  errorRenderer: BubbleRenderers.Error,
}
const bubbleProps: InstanceType<typeof TrBubble>['$props'] = {
  ...props,
  'onState-change': ({ key, value, messageIndex, contentIndex }) =>
    void [key.toUpperCase(), value, messageIndex.toFixed(), contentIndex.toFixed()],
}
const listProps: InstanceType<typeof TrBubbleList>['$props'] = {
  ...list,
  'onBubble-event': (event: BubbleEvent & { messageIndex: number; contentIndex: number }) => void event.payload,
}
const providerProps: InstanceType<typeof TrBubbleProvider>['$props'] = provider
const slots: BubbleSlots = {
  prefix: ({ role }) => h('span', role),
  'content-footer': ({ messages, contentIndex }) => h('span', messages[0].id ?? String(contentIndex)),
}
const listSlots: BubbleListSlots = { after: ({ messageIndexes }) => h('span', messageIndexes.join(',')) }
declare const bubbleInstance: InstanceType<typeof TrBubble>
bubbleInstance.$slots['content-footer']?.({ messages: [message], role: 'assistant', contentIndex: 1 })
declare const instance: InstanceType<typeof BubbleList>
instance.$slots.after?.({ messages: [message], role: 'assistant', messageIndexes: [1] })
// @ts-expect-error A list slot requires the original message indexes.
instance.$slots.after?.({ messages: [message], role: 'assistant' })
const scrolling: Promise<void> = instance.scrollToBottom('smooth')
const scrollRef = ref<HTMLElement | null>(null)
const scroll: UseAutoScrollReturn = useAutoScroll({ scrollRef, contentRef: scrollRef, enabled: () => true })
const legacy: UseAutoScrollReturn = useAutoScroll(scrollRef, ref(0), { contentTarget: scrollRef })
const rendererProps: BubbleContentRendererProps = { message, contentIndex: 0 }
useMessageContent(rendererProps).contentText.value.toUpperCase()
const { restMessage, restProps } = useOmitMessageFields(rendererProps, ['reasoning_content'])
const { renderer, attributes } = useBubbleContentRenderer(restMessage, rendererProps.contentIndex).value
const contentRenderer = h(renderer, { ...attributes, ...restProps.value })
const boxRenderer: Component = useBubbleBoxRenderer(groups[0].messages).value.renderer
const errorRenderer = useBubbleErrorRenderer().value
if (errorRenderer) h(errorRenderer, { message })
useBubbleEventFn()({ name: 'retry', payload: { id: 'answer' } })
useBubbleStateChangeFn()('open', true)
useAskUser(question, state, useBubbleEventFn())
const { toolCall, toolCallWithResult, state: toolState } = useToolCall({ ...rendererProps, toolCallIndex: 0 })
toolCall.value?.function.name.toUpperCase()
const open: boolean | undefined = toolState.value.open
const { arguments: args, result } = toolCallWithResult.value
const toolProps: InstanceType<typeof BubbleRenderers.Tool>['$props'] = { ...rendererProps, toolCallIndex: 1 }
// @ts-expect-error A standalone Tool needs an explicit index into message.tool_calls.
const missingToolIndex: InstanceType<typeof BubbleRenderers.Tool>['$props'] = rendererProps
const builtins = [
  BubbleRenderers.AskUser,
  BubbleRenderers.Image,
  BubbleRenderers.Loading,
  BubbleRenderers.Reasoning,
  BubbleRenderers.Tool,
  BubbleRenderers.Tools,
  BubbleRenderers.ToolRole,
] satisfies Component[]
// @ts-expect-error Only single and split are supported.
const invalidMode: BubbleProps = { contentRenderMode: 'group' }
// @ts-expect-error Custom groups must map back to original indexes.
const invalidGroup: BubbleListProps = { messages: [], groupStrategy: (messages) => [{ role: 'user', messages }] }
// @ts-expect-error A content index is numeric.
const invalidRenderer: BubbleContentRendererProps = { message, contentIndex: '0' }
const invalidQuestion: AskUserContent = {
  type: 'ask_user',
  // @ts-expect-error Choice questions must specify selection and custom-answer behavior.
  questions: [{ id: 'env', question: 'Where?', options: [{ label: 'Local' }] }],
}
void [
  bubbleProps,
  listProps,
  providerProps,
  slots,
  listSlots,
  scrolling,
  scroll,
  legacy,
  builtins,
  open,
  args,
  result,
  toolProps,
  missingToolIndex,
  contentRenderer,
  boxRenderer,
  invalidMode,
  invalidGroup,
  invalidRenderer,
  invalidQuestion,
]
