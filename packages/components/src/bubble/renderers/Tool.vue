<script setup lang="ts">
import {
  IconArrowDown,
  IconCancelled,
  IconClose,
  IconError,
  IconLoading,
  IconPlugin,
  IconWarning,
} from '@opentiny/tiny-robot-svgs'
import { type Component, computed, nextTick, ref, useCssModule, watch, watchEffect } from 'vue'
import { type ToolCallState, useBubbleEventFn, useToolCall } from '../composables'
import { BubbleContentRendererProps, ChatMessageContent } from '../index.type'
import ToolApprovalActions from './ToolApprovalActions.vue'

const props = defineProps<
  BubbleContentRendererProps<
    ChatMessageContent,
    {
      toolCall?: Record<string, ToolCallState>
    }
  > & { toolCallIndex: number }
>()

const { toolCall, toolCallWithResult, state } = useToolCall(props)
const toolName = computed(() => toolCall.value?.function.name || 'Untitled')

const textAndIconMap = new Map<string, { text: string; icon: Component }>([
  ['running', { text: '正在调用', icon: IconLoading }],
  ['success', { text: '已调用', icon: IconPlugin }],
  ['failed', { text: '调用失败', icon: IconError }],
  ['cancelled', { text: '已取消', icon: IconCancelled }],
  ['awaiting-approval', { text: '等待确认', icon: IconWarning }],
  ['denied', { text: '已拒绝', icon: IconClose }],
])

const textAndIcon = computed(() => {
  const status = state.value?.status || ''
  return textAndIconMap.get(status) || { text: '', icon: IconPlugin }
})

const description = computed(() => (typeof state.value.description === 'string' ? state.value.description : ''))

const prettyJSON = (json: unknown, space = 2) => {
  let prettyJson = ''

  try {
    if (typeof json === 'string') {
      prettyJson = JSON.stringify(JSON.parse(json), null, space)
    } else {
      prettyJson = JSON.stringify(json, null, space)
    }
  } catch {}

  return prettyJson
}

const classes = useCssModule()

// Escape HTML entities to prevent XSS attacks when rendering with v-html
const escapeHtml = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')

const highlightJSON = (json: string): string => {
  if (!json) {
    return ''
  }

  // Escape HTML entities first to prevent XSS attacks
  let jsonStr = escapeHtml(json)

  jsonStr = jsonStr.replace(
    /("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/g,
    (match) => {
      let className = 'number'
      if (/^"/.test(match)) {
        className = /:$/.test(match) ? 'key' : 'string'
      } else if (/true|false/.test(match)) {
        className = 'boolean'
      } else if (/null/.test(match)) {
        className = 'null'
      }
      return `<span class="${classes[className]}">${match}</span>`
    },
  )

  return jsonStr
}

const jsonStr = computed(() => {
  return prettyJSON(toolCallWithResult.value, 2)
})

const detail = computed(() => {
  return highlightJSON(jsonStr.value)
})

const detailRef = ref<HTMLDivElement | null>(null)

watch(jsonStr, (_, oldValue) => {
  if (oldValue === '' || oldValue === '{}') {
    return
  }

  nextTick(() => {
    if (!detailRef.value) {
      return
    }

    detailRef.value.scrollTo({
      top: detailRef.value.scrollHeight,
      behavior: 'smooth',
    })
  })
})

const open = ref(false)

watchEffect(() => {
  open.value = state.value.open ?? false
})

const handleBubbleEvent = useBubbleEventFn()

const emitToolAction = (action: 'resume' | 'reject') => {
  const toolCallId = toolCall.value?.id
  if (!toolCallId || state.value.status !== 'awaiting-approval') {
    return
  }

  handleBubbleEvent({
    name: `tool-call:${action}`,
    payload: { toolCallId },
  })
}

const handleClick = () => {
  open.value = !open.value

  const toolCallId = toolCall.value?.id
  if (toolCallId) {
    handleBubbleEvent({
      name: 'state:update',
      payload: {
        key: 'toolCall',
        value: {
          ...props.message.state?.toolCall,
          [toolCallId]: { ...state.value, open: open.value },
        },
      },
    })
  }
}
</script>

<template>
  <div class="tr-bubble__tool-call" :class="{ open }" data-type="tool-call">
    <button type="button" class="header" :aria-expanded="open" @click="handleClick">
      <span class="header-left">
        <component :is="textAndIcon.icon" class="header-icon" :class="`icon-${state.status}`" aria-hidden="true" />
        <span class="tool-info">
          <span class="title-row">
            <span>{{ textAndIcon.text }}&nbsp;</span>
            <span class="title" :title="toolName">{{ toolName }}</span>
          </span>
          <span v-if="description" class="description" :title="description">{{ description }}</span>
        </span>
      </span>
      <span class="header-right">
        <IconArrowDown class="expand-icon" :class="{ '-rotate-90': !open }" aria-hidden="true" />
      </span>
    </button>
    <ToolApprovalActions v-if="state.status === 'awaiting-approval'" class="tool-actions" @action="emitToolAction" />
    <div v-show="open" class="tr-bubble__tool-divider" aria-hidden="true"></div>
    <div v-show="open" class="detail" v-html="detail" ref="detailRef"></div>
  </div>
</template>

<style lang="less" scoped>
@card-padding: 12px;

.tr-bubble__tool-call {
  --tool-title-line-height: 24px;

  display: flow-root;
  font-size: 14px;
  line-height: var(--tool-title-line-height);
  color: var(--tr-text-secondary);
  background-color: var(--tr-bubble-tool-call-bg);
  border-radius: 12px;
  margin-block: var(--tr-bubble-tool-call-space-y);
  box-sizing: border-box;
  width: 100%;
  max-width: var(--tr-bubble-tool-call-max-width, 100%);

  &.open {
    padding-block-end: @card-padding;
  }

  // Give the shrink-to-fit bubble a preferred width that can still shrink on narrow screens.
  &::before {
    content: '';
    display: block;
    width: var(--tr-bubble-tool-call-min-width, 0px);
    max-width: 100%;
  }

  &:first-child {
    margin-top: 0;
  }

  &:last-child {
    margin-bottom: 0;
  }
}

.header {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  align-items: start;
  width: 100%;
  box-sizing: border-box;
  padding: @card-padding;
  border: 0;
  border-radius: inherit;
  color: inherit;
  background: transparent;
  font: inherit;
  text-rendering: inherit;
  text-align: start;
  cursor: pointer;

  &:focus-visible {
    outline: 2px solid currentColor;
    outline-offset: -2px;
  }

  .header-left {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    min-width: 0;
  }

  .tool-info {
    min-width: 0;
  }

  .title-row {
    display: flex;
    white-space: nowrap;
  }

  .title {
    color: var(--tr-text-primary);
    font-weight: 600;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .description {
    display: -webkit-box;
    overflow: hidden;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 1;
    color: var(--tr-text-secondary);
    font-size: 12px;
    line-height: 18px;
    word-break: break-word;
  }

  .header-right {
    display: flex;
    flex: none;
    align-items: center;
    block-size: var(--tool-title-line-height);
  }

  .header-icon {
    font-size: 20px;
    flex-shrink: 0;
    margin-block-start: calc((var(--tool-title-line-height) - 1em) / 2);

    &.icon-running {
      color: #898989;
      animation: spin 1s linear infinite;
    }

    &.icon-success {
      color: #898989;
    }

    &.icon-failed,
    &.icon-cancelled,
    &.icon-denied {
      color: var(--tr-color-error);
    }

    &.icon-awaiting-approval {
      color: var(--tr-color-warning);
    }
  }

  .expand-icon {
    font-size: 16px;

    &.-rotate-90 {
      transform: rotate(-90deg);
    }
  }
}

.tool-actions {
  margin-block: -4px @card-padding;
  margin-inline: (@card-padding + 28px) @card-padding;
}

.detail {
  margin-inline: @card-padding;
  white-space: pre-wrap;
  word-break: break-word;
  font-family: monospace;
  max-height: var(--tr-bubble-tool-call-max-height, 300px);
  overflow-y: auto;
}
</style>

<style module>
.key {
  color: var(--tr-bubble-tool-key-color);
}

.number {
  color: var(--tr-bubble-tool-number-color);
}

.string {
  color: var(--tr-bubble-tool-string-color);
}

.boolean {
  color: var(--tr-bubble-tool-boolean-color);
}

.null {
  color: var(--tr-bubble-tool-null-color);
}
</style>
