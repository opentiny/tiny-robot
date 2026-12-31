<script setup lang="ts">
import { IconArrowDown } from '@opentiny/tiny-robot-svgs'
import { composeParts, groupLabel, type StepGroup } from './parts/composeParts'
import { computed, inject, reactive } from 'vue'
import BubbleContentWrapper from './BubbleContentWrapper.vue'
import {
  createLoadingGroup,
  isAskUserContent,
  getAskUserContentFromToolCall,
  useBubbleErrorRenderer,
  useContentResolver,
} from './composables'
import { BUBBLE_PART_OPTIONS_KEY } from './constants'
import type { BubbleEvent, BubbleMessage, BubblePart, BubblePartContext, BubblePartRendererMatch } from './index.type'
import { createBubbleMessageKeyResolver } from './messageGroups'
import { resolveParts } from './parts/resolveParts'

const props = defineProps<{ messages: BubbleMessage[] }>()
const emit = defineEmits<{
  (e: 'state-change', payload: { key: string; value: unknown; messageIndex: number; contentIndex: number }): void
  (e: 'bubble-event', payload: BubbleEvent & { messageIndex: number; contentIndex: number }): void
}>()
const options = inject(BUBBLE_PART_OPTIONS_KEY, undefined)
const resolveContent = useContentResolver()
const errorRenderer = useBubbleErrorRenderer()
const matches = computed(() =>
  [...(options?.partRendererMatches ?? [])].sort((a, b) => (a.priority ?? 0) - (b.priority ?? 0)),
)
const sources = computed(() => {
  const keyFor = createBubbleMessageKeyResolver(props.messages)
  return props.messages.map((message, index) => {
    const content = resolveContent(message)
    const items =
      Array.isArray(content) && content.length
        ? content
        : [{ type: 'text', text: typeof content === 'string' ? content : '' }]
    const legacy =
      (!matches.value.length && !options?.collapseIntermediateSteps) ||
      !!message.loading ||
      message.state?.error != null ||
      (!!message.role && !['assistant', 'tool'].includes(message.role)) ||
      items.some((item, i) =>
        options?.contentRendererMatches?.some((match) =>
          match.find(message, item, i, { resolvedMessageContent: content }),
        ),
      )
    // Kit 会把 ask_user 投影成正文项。沿用它的 contentIndex，在对应调用位置只展示一次。
    const questions = new Map<number, number>()
    const runtime = message.state?.askUserRuntime as { toolCallId?: string } | undefined
    items.forEach((item, contentIndex) => {
      if (!isAskUserContent(item)) return
      const id = item.id ?? runtime?.toolCallId
      const index = message.tool_calls?.findIndex(
        (call, i) => !questions.has(i) && (!id || id === call.id) && getAskUserContentFromToolCall(call),
      )
      if (index !== undefined && index >= 0) questions.set(index, contentIndex)
    })
    return {
      message,
      questions,
      key: keyFor(message) ?? 'position:' + index,
      items,
      legacy,
      count: items.length,
      loadingGroup: message.loading && items.length > 1 ? createLoadingGroup() : undefined,
    }
  })
})
const entries = computed(() => resolveParts(sources.value))
const context = computed<BubblePartContext>(() => ({
  messages: props.messages,
  parts: entries.value.filter((item): item is BubblePart => item.type !== 'legacy'),
}))
const matched = computed(() => {
  const result = new Map<string, BubblePartRendererMatch>()
  for (const part of context.value.parts) {
    const match = matches.value.find((candidate) => candidate.find(part, context.value))
    if (match) result.set(part.key, match)
  }
  return result
})
const rows = computed(() =>
  composeParts(entries.value, context.value, options?.collapseIntermediateSteps, matched.value),
)
const expanded = reactive(new Set<string>())
// 合并后的组只要包含用户主动展开的步骤，就保留展开状态。
const openGroups = computed(() => {
  const open = new Set<StepGroup>()
  for (const { entry, group } of rows.value) {
    if (group && expanded.has(entry.key)) open.add(group)
  }
  return open
})
function toggle(group: StepGroup) {
  const open = openGroups.value.has(group)
  for (const part of group.parts) {
    if (open) expanded.delete(part.key)
    else expanded.add(part.key)
  }
}
</script>

<template>
  <template v-for="{ entry, group } in rows" :key="entry.key">
    <template v-if="entry.type === 'legacy'">
      <BubbleContentWrapper
        v-for="(_, i) in sources[entry.messageIndex].count"
        :key="i"
        :message="messages[entry.messageIndex]"
        :content-index="i"
        :loading-group="sources[entry.messageIndex].loadingGroup"
        @state-change="emit('state-change', { ...$event, messageIndex: entry.messageIndex })"
        @bubble-event="emit('bubble-event', { ...$event, messageIndex: entry.messageIndex })"
      />
      <component
        v-if="errorRenderer && messages[entry.messageIndex].state?.error != null"
        :is="errorRenderer"
        :message="messages[entry.messageIndex]"
      />
    </template>
    <template v-else>
      <button
        v-if="group && group.parts[0] === entry"
        type="button"
        class="tr-bubble__steps"
        :aria-expanded="openGroups.has(group)"
        @click="toggle(group)"
      >
        <span>{{ groupLabel(group) }}</span><IconArrowDown />
      </button>
      <div v-show="!group || openGroups.has(group)" class="tr-bubble__part">
        <BubbleContentWrapper
          :message="entry.parent"
          :content-index="entry.type === 'content' ? entry.contentIndex : 0"
          :unit="{ part: entry, context, match: matched.get(entry.key) }"
          @state-change="emit('state-change', { ...$event, messageIndex: entry.messageIndex })"
          @bubble-event="emit('bubble-event', { ...$event, messageIndex: entry.messageIndex })"
        />
      </div>
    </template>
  </template>
</template>
<style scoped lang="less">
.tr-bubble__steps {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 0;
  background: none;
  border: 0;
  color: var(--tr-text-secondary);
  cursor: pointer;
  font: inherit;
  font-size: 14px;
  text-align: start;
  &:hover {
    color: var(--tr-text-primary);
  }
  &[aria-expanded='false'] svg {
    transform: rotate(-90deg);
  }
}
.tr-bubble__part {
  min-width: 0;
}
</style>
