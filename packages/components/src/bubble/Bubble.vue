<script setup lang="ts">
import { computed, inject, ref, toValue } from 'vue'
import BubbleContentSequence from './BubbleContentSequence.vue'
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
  resolveBubbleMessageContent,
} from './composables'
import { BUBBLE_LIST_CONTEXT_KEY, BUBBLE_PART_OPTIONS_KEY } from './constants'
import { createBubbleMessageKeyResolver } from './messageGroups'
import type { BubbleEvent, BubbleMessage, BubbleMessageGroup, BubbleProps, BubbleSlots } from './index.type'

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

  const { role, content, reasoning_content, tool_calls, tool_call_id, name, id, loading, state, metadata } = props
  return [{ role, content, reasoning_content, tool_calls, tool_call_id, name, id, loading, state, metadata }]
})

const partOptions = inject(BUBBLE_PART_OPTIONS_KEY, undefined)
const useParts = computed(() => !!partOptions?.partRendererMatches?.length || !!partOptions?.collapseIntermediateSteps)
const messageKey = computed(() => createBubbleMessageKeyResolver(messages.value))
const messageParts = computed(() =>
  messages.value.map((message) => {
    const content = contentResolver(message)
    const count = Array.isArray(content) ? content.length : 0
    return {
      message,
      // 字符串和空数组也需要一个渲染位置，用于显示文本、加载状态或工具调用。
      count: Math.max(1, count),
      split: props.contentRenderMode === 'split' && messages.value.length === 1 && count > 0,
      loadingGroup: message.loading && count > 1 ? createLoadingGroup() : undefined,
    }
  }),
)

const hasMessageError = (message: BubbleMessage) => message.state?.error != null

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
  <div class="tr-bubble" ref="bubbleRef" v-show="!hidden" :data-role="props.role" :data-placement="props.placement">
    <slot name="prefix" :messages="messages" :role="role"></slot>
    <div class="tr-bubble__body">
      <component
        v-if="props.avatar"
        :is="props.avatar"
        class="tr-bubble__avatar"
        :class="$style['tr-bubble__avatar']"
      />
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
            v-if="errorRenderer && hasMessageError(messages.at(0)!)"
            :is="errorRenderer"
            :message="messages.at(0)!"
          ></component>
        </template>
        <template v-else>
          <BubbleBoxWrapper :role="props.role" :placement="props.placement" :shape="props.shape" :messages="messages">
            <BubbleContentSequence
              v-if="useParts"
              :messages="messages"
              @state-change="emit('state-change', $event)"
              @bubble-event="emit('bubble-event', $event)"
            />
            <template v-else>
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
                  v-if="errorRenderer && hasMessageError(message)"
                  :is="errorRenderer"
                  :message="message"
                ></component>
              </template>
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

<style lang="less" scoped>
.tr-bubble {
  display: flex;
  align-items: flex-start;
}

.tr-bubble__body {
  flex: 1;
  min-width: 0;

  display: grid;
  grid-template-columns: auto minmax(0, 1fr); /* 左侧头像，右侧内容 */
  grid-template-rows: auto auto;
}

.tr-bubble__content {
  grid-area: 1 / 2;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
  width: 100%;
  user-select: none;
}

.tr-bubble__box {
  max-width: var(--tr-bubble-max-width);
  min-width: var(--tr-bubble-min-width);
  width: fit-content;
  user-select: text;
}

.tr-bubble__after {
  grid-area: 2 / 2;
  position: relative;
}

[data-placement='end'] {
  .tr-bubble__body {
    grid-template-columns: minmax(0, 1fr) auto; /* 左侧内容，右侧头像 */

    & > * {
      justify-self: end;
    }
  }

  .tr-bubble__content {
    grid-area: 1 / 1;
    align-items: flex-end;
  }

  .tr-bubble__after {
    grid-area: 2 / 1;
  }
}
</style>

<style module>
[data-placement='start'] .tr-bubble__avatar {
  margin-right: var(--tr-bubble-gap);
  grid-area: 1 / 1;
}

[data-placement='end'] .tr-bubble__avatar {
  margin-left: var(--tr-bubble-gap);
  grid-area: 1 / 2;
}
</style>
