<script setup lang="ts">
import { IconArrowDown, IconAtom } from '@opentiny/tiny-robot-svgs'
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useBubbleContentRenderer, useBubbleEventFn, useOmitMessageFields } from '../composables'
import { BubbleContentRendererProps, ChatMessageContent } from '../index.type'

defineOptions({
  inheritAttrs: false,
})

const props = defineProps<
  BubbleContentRendererProps<
    ChatMessageContent,
    {
      thinking?: boolean
      thinkingAborted?: boolean
      open?: boolean
    }
  > & { standalone?: boolean }
>()

const { restMessage, restProps } = useOmitMessageFields(props, ['reasoning_content'])

const renderer = useBubbleContentRenderer(restMessage, props.contentIndex)
const title = computed(() => {
  if (props.message.state?.thinking) return '正在思考'
  return props.message.state?.thinkingAborted ? '停止思考' : '已思考'
})

const open = ref(true)
const displayedReasoningContent = ref(props.message.reasoning_content ?? '')
// Completed lines are rendered as their own blocks so that appending text only lays out the last line again. The last line
// stays a bare text node, because WebKit adds a line break to the copied text when the selection ends with a block.
// The template must not add whitespace before the last line, because it would be displayed.
const reasoningLines = computed(() => {
  const completed = displayedReasoningContent.value.split('\n')
  const last = completed.pop()
  return { completed, last }
})
const detailRef = ref<HTMLParagraphElement | null>(null)

let renderFrame: number | null = null

const scrollDetailToBottom = () => {
  if (!open.value || !detailRef.value) {
    return
  }

  detailRef.value.scrollTop = detailRef.value.scrollHeight
}

const scheduleDetailUpdate = () => {
  if (typeof window === 'undefined' || typeof window.requestAnimationFrame !== 'function') {
    displayedReasoningContent.value = props.message.reasoning_content ?? ''
    return
  }

  if (renderFrame !== null) {
    return
  }

  renderFrame = window.requestAnimationFrame(() => {
    renderFrame = null
    displayedReasoningContent.value = props.message.reasoning_content ?? ''
    nextTick(scrollDetailToBottom)
  })
}

watch(
  () => props.message.state?.open,
  (value) => {
    // 思考过程默认展开
    open.value = value ?? true
    if (open.value) {
      scheduleDetailUpdate()
    }
  },
  { immediate: true },
)

watch(() => props.message.reasoning_content, scheduleDetailUpdate, { immediate: true })

const handleBubbleEvent = useBubbleEventFn()

const handleClick = () => {
  open.value = !open.value
  if (open.value) {
    scheduleDetailUpdate()
  }

  handleBubbleEvent({
    name: 'state:update',
    payload: {
      key: 'open',
      value: open.value,
    },
  })
}

onBeforeUnmount(() => {
  if (renderFrame !== null && typeof window !== 'undefined') {
    window.cancelAnimationFrame(renderFrame)
    renderFrame = null
  }
})
</script>

<template>
  <div class="tr-bubble__reasoning" data-type="reasoning" v-bind="$attrs">
    <div class="header" @click="handleClick">
      <div class="icon-and-text" :class="{ thinking: props.message.state?.thinking }">
        <IconAtom />
        <span class="title">{{ title }}</span>
      </div>
      <IconArrowDown class="expand-icon" :class="{ '-rotate-90': !open }" />
    </div>
    <div v-show="open" class="detail">
      <div class="side-border">
        <div class="dot-wrapper">
          <div class="dot"></div>
        </div>
        <div class="border-line"></div>
      </div>
      <p class="detail-content" ref="detailRef">
        <span v-for="(line, index) in reasoningLines.completed" :key="index" class="detail-line">{{
          line + '\n'
        }}</span>{{ reasoningLines.last }}
      </p>
    </div>
  </div>
  <component
    v-if="!standalone"
    :is="renderer.renderer"
    v-bind="{ ...renderer.attributes, message: restProps.message, contentIndex: restProps.contentIndex }"
  />
</template>

<style lang="less" scoped>
.header {
  font-size: 16px;
  line-height: 1.5;
  color: var(--tr-text-secondary);
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;

  &:hover {
    color: var(--tr-text-primary);
  }

  .icon-and-text {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .expand-icon.-rotate-90 {
    transform: rotate(-90deg);
  }
}

@keyframes thinking-pulse {
  20% {
    opacity: 1;
  }
  50% {
    opacity: 0.5;
  }
  80% {
    opacity: 1;
  }
}

.thinking {
  animation: thinking-pulse 1.5s infinite linear;
}

.detail {
  color: var(--tr-text-secondary);
  margin-block-start: 8px;
  white-space: pre-line;
  display: flex;
  gap: 8px;
  align-items: center;

  p.detail-content {
    font-size: 14px;
    line-height: 16px;
    margin: 0;
    white-space: pre-wrap;
    word-break: break-word;
    max-height: var(--tr-bubble-reasoning-max-height, 300px);
    overflow-y: auto;

    & + p.detail-content {
      margin-top: 1em;
    }

    .detail-line {
      display: block;
    }
  }

  .side-border {
    width: 16px;
    flex-shrink: 0;
    align-self: stretch;
    display: flex;
    flex-direction: column;
    align-items: center;

    .dot-wrapper {
      width: 4px;
      height: 16px;
      display: flex;
      align-items: center;
      flex-shrink: 0;
    }

    .dot {
      width: 4px;
      height: 4px;
      border-radius: 50%;
      background-color: var(--tr-text-primary);
    }

    .border-line {
      flex: 1;
      width: var(--tr-bubble-reasoning-side-border-width, 1.5px);
      background-color: var(--tr-bubble-reasoning-side-border-color, var(--tr-border-color-disabled));
      border-radius: 1px;
    }
  }
}
</style>
