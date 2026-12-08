<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { configureVanillaTheme, createQuickAssist, type QuickAssistInstance } from '@opentiny/tiny-robot/vanilla'
import { TrChatUI, type ChatUIData, type ChatUIOptions } from '@opentiny/tiny-robot-chat'
import { MOCK_HISTORY_GROUPS, MOCK_MODELS, MOCK_PROMPTS } from './mockData'

const props = defineProps<{
  component: string
  scenario: string
  colorMode: 'light' | 'dark'
}>()

const anchorRef = ref<HTMLElement | null>(null)
let qaInstance: QuickAssistInstance | null = null

onMounted(() => {
  if (props.component !== 'quick-assist' || !anchorRef.value) return

  configureVanillaTheme({ colorMode: props.colorMode })
  qaInstance = createQuickAssist({
    adapter: {
      submit() {
        // No-op deterministic mock for visual baseline
      },
    },
    input: {
      placeholder: '输入针对选中内容的提问...',
      submitLabel: '发送',
    },
  })

  qaInstance.activate({
    text: 'TinyRobot 视觉回归测试在固定 Linux 容器下执行像素比对。',
    anchor: anchorRef.value,
    open: 'popover',
    suggestions: [
      { id: 'explain', label: '解释核心机制', prompt: '解释核心机制' },
      { id: 'summarize', label: '总结检查要点', prompt: '总结检查要点' },
      { id: 'translate', label: '翻译为英文', prompt: '翻译为英文' },
    ],
  })
})

onBeforeUnmount(() => {
  qaInstance?.destroy()
  qaInstance = null
})

const chatEmptyData: ChatUIData = {
  conversation: {
    items: [
      { id: 'conv-1', title: '新对话' },
      { id: 'conv-2', title: '多框架架构评审' },
    ],
    activeId: 'conv-1',
    title: 'TinyRobot 对话',
    history: MOCK_HISTORY_GROUPS,
  },
  bubble: {
    messages: [],
  },
  model: {
    options: MOCK_MODELS,
    selectedId: 'deepseek-r1',
  },
}

const chatConversationData: ChatUIData = {
  conversation: {
    items: [
      { id: 'conv-1', title: '视觉基线建立指南' },
      { id: 'conv-2', title: '样式 Token 对比度检查' },
    ],
    activeId: 'conv-1',
    title: '视觉基线建立指南',
    history: MOCK_HISTORY_GROUPS,
  },
  bubble: {
    messages: [
      {
        id: 'c-msg-1',
        role: 'user',
        content: '如何保证 Vue、React、Angular 三端组件的视觉一致性？',
      },
      {
        id: 'c-msg-2',
        role: 'assistant',
        content:
          '通过三层保障：1) 单一样式事实源 @opentiny/tiny-robot-styles；2) 自动化 Token 对称性与对比度检查；3) 固定 Linux Docker 环境的 Playwright 共享视觉基线。',
      },
    ],
  },
  model: {
    options: MOCK_MODELS,
    selectedId: 'deepseek-r1',
  },
}

const chatUiOptions: ChatUIOptions = {
  welcome: {
    title: 'TinyRobot AI 工作台',
    description: '选择推荐提示词或直接输入问题开始对话。',
  },
  prompts: {
    items: MOCK_PROMPTS,
  },
  anchor: false,
}
</script>

<template>
  <section v-if="component === 'quick-assist'" class="visual-stage-box" style="min-height: 360px; padding-top: 32px">
    <p style="margin: 0 0 12px; font-size: 14px; color: var(--tr-text-secondary)">
      选中以下段落即可呼出独立 Vanilla QuickAssist 面板：
    </p>
    <mark
      ref="anchorRef"
      style="
        display: inline-block;
        padding: 4px 8px;
        border-radius: 4px;
        background: var(--tr-color-primary-light);
        color: var(--tr-text-primary);
      "
    >
      TinyRobot 视觉回归测试在固定 Linux 容器下执行像素比对。
    </mark>
  </section>

  <section
    v-else-if="component === 'chat'"
    style="height: 700px; border: 1px solid var(--tr-border-color-default); border-radius: 12px; overflow: hidden"
  >
    <TrChatUI v-if="scenario === 'empty'" :is-empty="true" :data="chatEmptyData" :ui="chatUiOptions" />
    <TrChatUI v-else :is-empty="false" :data="chatConversationData" :ui="chatUiOptions" />
  </section>
</template>
