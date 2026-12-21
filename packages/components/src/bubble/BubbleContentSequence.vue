<script setup lang="ts">
import type { ChatMessage } from '@opentiny/tiny-robot-kit'
import { computed, inject, toValue } from 'vue'
import BubbleContentWrapper from './BubbleContentWrapper.vue'
import {
  getAskUserContentFromToolCall,
  isAskUserContent,
  useBubbleErrorRenderer,
  useBubbleMessageGroup,
  useBubbleStore,
  useContentResolver,
} from './composables'
import { useBubbleContentAttributes } from './composables/useBubbleContentRenderer'
import { BUBBLE_CONTENT_RENDERER_MATCHES_KEY, BUBBLE_LIST_CONTEXT_KEY, BUBBLE_SKILL_CARD_KEY } from './constants'
import type { BubbleAttributes, BubbleEvent, BubbleMessage, ChatMessageContent } from './index.type'
import { defaultContentRendererMatches } from './renderers/defaultRenderers'
import Reasoning from './renderers/Reasoning.vue'
import SkillActivity from './renderers/SkillActivity.vue'
import ToolRole from './renderers/ToolRole.vue'
import Tools from './renderers/Tools.vue'
import { resolveToolCallStatus, type ToolCallState, type ToolCallStatus } from './composables/useToolCall'
import {
  collectSkillCallResults,
  getSkillToolName,
  isSkillToolNameFragment,
  type SkillActivityEntry,
} from './skillActivity'

const props = defineProps<{
  messages: BubbleMessage[]
  contentIndex?: number
  /** Explicit false takes precedence over loading or thinking flags left on messages. */
  requestProcessing?: boolean
}>()

const emit = defineEmits<{
  (e: 'state-change', payload: { key: string; value: unknown; messageIndex: number; contentIndex: number }): void
  (e: 'bubble-event', payload: BubbleEvent & { messageIndex: number; contentIndex: number }): void
}>()

const resolveContent = useContentResolver()
const resolveContentAttributes = useBubbleContentAttributes()
const errorRenderer = useBubbleErrorRenderer()
const store = useBubbleStore<{ toolCallDefaultStatus?: ToolCallStatus }>()
const listContext = inject(BUBBLE_LIST_CONTEXT_KEY)
const isSkillCardEnabled = inject(BUBBLE_SKILL_CARD_KEY, () => false)
const messageGroup = useBubbleMessageGroup()
const localSkillResults = computed(() => collectSkillCallResults(props.messages.entries()))
const getSkillCallResult = (messageIndex: number, toolCallIndex: number) => {
  const group = toValue(messageGroup)
  return listContext && group
    ? listContext.getSkillCallResult(group, messageIndex, toolCallIndex)
    : localSkillResults.value.get(messageIndex)?.get(toolCallIndex)
}
const rendererMatches = inject(BUBBLE_CONTENT_RENDERER_MATCHES_KEY, defaultContentRendererMatches)
const customMatches = computed(() =>
  toValue(rendererMatches).filter((match) => !defaultContentRendererMatches.includes(match)),
)

const getContentItems = (content: ChatMessageContent | undefined) => {
  const items = Array.isArray(content) ? content : [{ type: 'text', text: content ?? '' }]
  return items.length > 0 ? items : [{ type: 'text', text: '' }]
}

const hasVisibleContent = (items: ReturnType<typeof getContentItems>) =>
  items.some((item) => item.type !== 'text' || String(item.text ?? '').trim())

const hasCustomRenderer = (message: BubbleMessage, content: ChatMessageContent | undefined, contentIndex?: number) =>
  customMatches.value.some((match) =>
    getContentItems(content).some(
      (item, index) =>
        (contentIndex === undefined || index === contentIndex) &&
        match.find(message, item, index, { resolvedMessageContent: content }),
    ),
  )

const findRendererMatch = (message: BubbleMessage, content: ChatMessageContent | undefined) => {
  const item = getContentItems(content)[0]
  return toValue(rendererMatches).find((candidate) =>
    candidate.find(message, item, 0, { resolvedMessageContent: content }),
  )
}

// Match the same remainder as Reasoning and Tools before sharing a result with the Skill card.
function renderToolResult(message: BubbleMessage): string | undefined {
  const renderer = findRendererMatch(message, resolveContent(message))?.renderer
  if (renderer === Reasoning && message.reasoning_content) {
    const { reasoning_content: _reasoning, ...remainder } = message
    return renderToolResult(remainder)
  }
  if (renderer === Tools && message.tool_calls?.length) {
    const { tool_calls: _calls, ...remainder } = message
    return renderToolResult(remainder)
  }
  if (renderer === ToolRole && typeof message.content === 'string') return message.content
}

const terminalStatuses = new Set<ToolCallStatus>(['success', 'failed', 'cancelled', 'denied'])

type ContentRow = {
  key: string
  messageIndex: number
  hideToolCards?: boolean
  toolCallIndex?: number
}

type SkillActivityRow = {
  key: string
  entries: SkillActivityEntry[]
  attributes?: BubbleAttributes
  inProgress?: boolean
  ended?: boolean
}

const rows = computed<(ContentRow | SkillActivityRow)[]>(() => {
  if (!isSkillCardEnabled()) {
    return props.messages.map((_, messageIndex) => ({ key: `message-${messageIndex}`, messageIndex }))
  }

  const output: (ContentRow | SkillActivityRow)[] = []
  const lastMessage = props.messages.at(-1)
  let activity: SkillActivityRow | undefined
  let lastAssistant: (BubbleMessage & Pick<ChatMessage, 'metadata'>) | undefined
  let waitingForSkillName = false
  // Buffer standalone reasoning until the next visible item determines where it belongs.
  let pendingReasoning: ContentRow[] = []
  const endActivity = () => {
    if (activity) activity.ended = true
    output.push(...pendingReasoning)
    pendingReasoning = []
    activity = undefined
  }
  const takeReasoning = () => {
    const entries = pendingReasoning.map(({ key, messageIndex }) => ({
      key,
      reasoning: props.messages[messageIndex].reasoning_content ?? '',
      thinking: props.messages[messageIndex].state?.thinking === true,
    }))
    pendingReasoning = []
    return entries
  }

  for (const [messageIndex, message] of props.messages.entries()) {
    const row = { key: `message-${messageIndex}`, messageIndex }

    // Result messages still register their content in ToolRole by tool_call_id.
    if (message.role === 'tool' && !message.loading && message.state?.error == null) {
      if (activity && customMatches.value.length && hasCustomRenderer(message, resolveContent(message))) {
        endActivity()
      }
      output.push(row)
      continue
    }

    if ((props.contentIndex ?? 0) > 0 || message.role !== 'assistant' || message.state?.error != null) {
      endActivity()
      output.push(row)
      continue
    }

    lastAssistant = message
    const calls = message.tool_calls ?? []
    const reasoning = message.reasoning_content?.trim() ?? ''
    const toolNames = calls.map(getSkillToolName)
    const toolStates = message.state?.toolCall as Record<string, ToolCallState> | undefined
    const choices = lastAssistant.metadata?.choices
    const streaming = Array.isArray(choices) && choices.some((choice) => choice?.finish_reason == null)
    const incompleteNames = calls.map(
      (call, index) =>
        streaming &&
        message === lastMessage &&
        props.requestProcessing !== false &&
        !toolNames[index] &&
        !toolStates?.[call.id]?.status &&
        isSkillToolNameFragment(call),
    )
    waitingForSkillName = incompleteNames.some(Boolean)
    const hasSkillCalls = toolNames.some(Boolean)
    const betweenCalls = activity && calls.length === 0
    if (!hasSkillCalls && !waitingForSkillName && !betweenCalls) {
      endActivity()
      output.push(row)
      continue
    }

    const content = resolveContent(message)
    if (hasCustomRenderer(message, content, hasSkillCalls || waitingForSkillName ? 0 : undefined)) {
      endActivity()
      output.push(row)
      continue
    }

    const items = getContentItems(content)
    const hasContent = hasVisibleContent(items)
    if (message.loading && (hasSkillCalls || hasContent)) {
      endActivity()
      output.push(row)
      continue
    }
    if (!hasSkillCalls && !waitingForSkillName) {
      if (hasContent) {
        endActivity()
        output.push(row)
      } else if (reasoning) {
        pendingReasoning.push(row)
      } else if (!message.loading && !props.requestProcessing) {
        output.push(row)
      }
      continue
    }

    const toolMessage = { ...message }
    if (reasoning) delete toolMessage.reasoning_content
    const toolContent = reasoning ? resolveContent(toolMessage) : content
    const toolContentItem = getContentItems(toolContent)[0]
    // Reasoning recursively selects a renderer for the remainder before Tools handles the calls.
    const toolRenderer =
      reasoning && customMatches.value.length ? findRendererMatch(toolMessage, toolContent) : undefined
    if (toolRenderer && customMatches.value.includes(toolRenderer)) {
      endActivity()
      output.push(row)
      continue
    }

    // Tools resolves the body again after the reasoning and tool-call renderers consume their fields.
    const { tool_calls: _toolCalls, ...bodyMessage } = toolMessage
    const hasBody = hasContent || hasVisibleContent(getContentItems(resolveContent(bodyMessage)))
    const foldReasoning = Boolean(reasoning && !hasBody && (toolNames[0] || incompleteNames[0]))
    if (hasBody || (reasoning && !foldReasoning)) {
      endActivity()
      output.push({ ...row, hideToolCards: true })
    }

    for (const [toolCallIndex, call] of calls.entries()) {
      const toolRow = { key: `${row.key}-tool-${call.id || toolCallIndex}`, messageIndex, toolCallIndex }
      const name = toolNames[toolCallIndex]
      if (incompleteNames[toolCallIndex]) {
        if (foldReasoning && toolCallIndex === 0) pendingReasoning.push(row)
        continue
      }
      if (!name) {
        endActivity()
        // AskUser is already rendered as message content when the resolver surfaces its form.
        if (!getAskUserContentFromToolCall(call) || !items.some(isAskUserContent)) {
          output.push(toolRow)
        }
        continue
      }

      if (!activity) {
        activity = {
          key: `${toolRow.key}-activity`,
          entries: [],
          attributes: resolveContentAttributes(toolMessage, toolContentItem, 0),
        }
        output.push(activity)
      }
      activity.entries.push(...takeReasoning())
      if (foldReasoning && toolCallIndex === 0) {
        activity.entries.push({ key: row.key, reasoning })
      }
      const status = resolveToolCallStatus(toolStates?.[call.id]?.status, store.toolCallDefaultStatus)
      const result = getSkillCallResult(messageIndex, toolCallIndex)
      activity.entries.push({
        key: toolRow.key,
        messageIndex,
        name,
        call,
        status,
        result: result && renderToolResult(result),
      })
    }
  }
  const thinking = pendingReasoning.some(({ messageIndex }) => props.messages[messageIndex].state?.thinking === true)
  if (
    activity &&
    props.requestProcessing !== false &&
    (props.requestProcessing ||
      waitingForSkillName ||
      (lastMessage?.role === 'assistant' && lastMessage.loading) ||
      thinking)
  ) {
    activity.inProgress = true
    activity.entries.push(...takeReasoning())
  } else {
    // A tool result can update the summary before the next assistant response arrives.
    const allCallsFinished = activity?.entries.every(
      (entry) => 'reasoning' in entry || (entry.status !== undefined && terminalStatuses.has(entry.status)),
    )
    if (
      activity &&
      (props.requestProcessing === false ||
        typeof lastAssistant?.metadata?.completedAt === 'number' ||
        (allCallsFinished && !Array.isArray(lastAssistant?.metadata?.choices)))
    ) {
      activity.ended = true
      if (thinking) activity.entries.push(...takeReasoning())
    }
    output.push(...pendingReasoning)
  }
  return output
})

const contentIndexes = (row: ContentRow) => {
  if (props.contentIndex !== undefined) return [props.contentIndex]
  if (row.toolCallIndex !== undefined) return [0]
  return getContentItems(resolveContent(props.messages[row.messageIndex])).map((_, index) => index)
}
</script>

<template>
  <template v-for="row in rows" :key="row.key">
    <SkillActivity
      v-if="'entries' in row"
      v-bind="row.attributes"
      :entries="row.entries"
      :in-progress="row.inProgress"
      :ended="row.ended"
      @bubble-event="emit('bubble-event', $event)"
    />
    <template v-else>
      <BubbleContentWrapper
        v-for="index in contentIndexes(row)"
        :key="index"
        :message="messages[row.messageIndex]"
        :content-index="index"
        :hide-tool-cards="row.hideToolCards"
        :tool-call-index="row.toolCallIndex"
        @state-change="emit('state-change', { ...$event, messageIndex: row.messageIndex })"
        @bubble-event="emit('bubble-event', { ...$event, messageIndex: row.messageIndex })"
      />
      <component
        v-if="contentIndex === undefined && errorRenderer && messages[row.messageIndex].state?.error != null"
        :is="errorRenderer"
        :message="messages[row.messageIndex]"
      />
    </template>
  </template>
</template>
