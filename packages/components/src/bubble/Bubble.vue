<script setup lang="ts">
import '@opentiny/tiny-robot-styles/bubble.css'
import {
  createBubbleMessageKeyResolver,
  hasBubbleMessageError,
  isBubbleToolResultGroup,
  resolveBubbleMessageParts,
  resolveBubbleMessageContent,
} from '@opentiny/tiny-robot-core/bubble'
import { computed, inject, ref, toValue } from 'vue'
import BubbleBoxWrapper from './BubbleBoxWrapper.vue'
import BubbleContentWrapper from './BubbleContentWrapper.vue'
import {
  setupBubblePropBoxRenderer,
  setupBubblePropContentRenderer,
  setupBubbleStore,
  createLoadingGroup,
  useBubbleErrorRenderer,
  useBubbleMessageGroup,
  useContentResolver,
  useCopyCleanup,
} from './composables'
import { BUBBLE_LIST_CONTEXT_KEY } from './constants'
import type { BubbleEvent, BubbleMessageGroup, BubbleProps, BubbleSlots } from './index.type'

const props = withDefaults(defineProps<BubbleProps>(), {
  placement: 'start',
  shape: 'corner',
  contentRenderMode: 'single',
  contentResolver: resolveBubbleMessageContent,
})

defineSlots<BubbleSlots>()

const contentResolver = useContentResolver(() => props.contentResolver)
const errorRenderer = useBubbleErrorRenderer()

const emit = defineEmits<{
  (e: 'state-change', payload: { key: string; value: unknown; messageIndex: number; contentIndex: number }): void
  (e: 'bubble-event', payload: BubbleEvent & { messageIndex: number; contentIndex: number }): void
}>()

// Provide bubble store if not already provided
setupBubbleStore()

// 从父级 BubbleItem 注入消息分组
const messageGroup_ = useBubbleMessageGroup()
const messageGroup = computed(() => toValue(messageGroup_) as BubbleMessageGroup | undefined)

const messages = computed(() => {
  if (messageGroup.value?.messages.length) {
    return messageGroup.value.messages
  }

  const { role, content, reasoning_content, tool_calls, tool_call_id, name, id, loading, state } = props
  return [{ role, content, reasoning_content, tool_calls, tool_call_id, name, id, loading, state }]
})

const messageKey = computed(() => createBubbleMessageKeyResolver(messages.value))
const messageParts = computed(() =>
  resolveBubbleMessageParts(messages.value, props.contentRenderMode, contentResolver).map(
    ({ groupLoading, ...part }) => ({
      ...part,
      loadingGroup: groupLoading ? createLoadingGroup() : undefined,
    }),
  ),
)

// Setup prop-level fallback renderers for responsive tracking
setupBubblePropBoxRenderer({ fallbackBoxRenderer: () => props.fallbackBoxRenderer })
setupBubblePropContentRenderer({ fallbackContentRenderer: () => props.fallbackContentRenderer })

const hidden = computed(() => {
  if (messages.value.length === 0) {
    return true
  }

  return props.hidden
})

// 检查 Bubble 是否在 BubbleList 下
const isInBubbleList = inject(BUBBLE_LIST_CONTEXT_KEY, false)
const bubbleRef = ref<HTMLDivElement | null>(null)

// 只有当 Bubble 不在 BubbleList 下时才使用 useCopyCleanup
if (!isInBubbleList) {
  useCopyCleanup(bubbleRef)
}
</script>

<template>
  <div
    class="tr-bubble"
    :class="{ 'tr-bubble--tool-only': isBubbleToolResultGroup(messages) }"
    ref="bubbleRef"
    v-show="!hidden"
    :data-role="props.role"
    :data-placement="props.placement"
  >
    <slot name="prefix" :messages="messages" :role="role"></slot>
    <div class="tr-bubble__body">
      <component v-if="props.avatar" :is="props.avatar" class="tr-bubble__avatar" />
      <div class="tr-bubble__content">
        <!-- 在 contentRenderMode 为 split 情况下，如果一个气泡内只有一条消息，且 content 为数组，对每个 content 数组的项都渲染一个 box -->
        <template v-if="messageParts[0]?.split">
          <BubbleBoxWrapper
            v-for="(_, index) in messageParts[0].count"
            :key="index"
            class="tr-bubble__box"
            :class="{ 'tr-bubble__box--loading': messageParts[0].loadingGroup }"
            :role="props.role"
            :placement="props.placement"
            :shape="props.shape"
            :messages="messages"
            :content-index="index"
          >
            <BubbleContentWrapper
              :message="messages.at(0)!"
              :loading-group="messageParts[0].loadingGroup"
              :content-index="index"
              @state-change="emit('state-change', { ...$event, messageIndex: 0 })"
              @bubble-event="emit('bubble-event', { ...$event, messageIndex: 0 })"
            ></BubbleContentWrapper>
            <slot name="content-footer" :messages="messages" :role="props.role" :content-index="index"></slot>
          </BubbleBoxWrapper>
          <component
            v-if="errorRenderer && hasBubbleMessageError(messages.at(0)!)"
            :is="errorRenderer"
            :message="messages.at(0)!"
          ></component>
        </template>
        <template v-else>
          <BubbleBoxWrapper :role="props.role" :placement="props.placement" :shape="props.shape" :messages="messages">
            <template
              v-for="({ message, count, loadingGroup }, msgIndex) in messageParts"
              :key="messageKey(message) ?? msgIndex"
            >
              <BubbleContentWrapper
                v-for="(_, contentIndex) in count"
                :loading-group="loadingGroup"
                :key="`content-${contentIndex}`"
                :message="message"
                :content-index="contentIndex"
                @state-change="emit('state-change', { ...$event, messageIndex: msgIndex })"
                @bubble-event="emit('bubble-event', { ...$event, messageIndex: msgIndex })"
              ></BubbleContentWrapper>
              <component
                v-if="errorRenderer && hasBubbleMessageError(message)"
                :is="errorRenderer"
                :message="message"
              ></component>
            </template>
            <slot name="content-footer" :messages="messages" :role="props.role"></slot>
          </BubbleBoxWrapper>
        </template>
      </div>
      <div class="tr-bubble__after">
        <slot name="after" :messages="messages" :role="role"></slot>
      </div>
    </div>
    <slot name="suffix" :messages="messages" :role="role"></slot>
  </div>
</template>
