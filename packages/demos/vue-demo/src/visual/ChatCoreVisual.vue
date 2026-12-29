<script setup lang="ts">
import { h, markRaw, ref } from 'vue'
import {
  TrAttachments,
  TrBubble,
  TrBubbleList,
  TrBubbleProvider,
  TrDropdownMenu,
  TrSender,
  UploadButton,
  VoiceButton,
  type SpeechHandler,
  TrSuggestionPillButton,
  TrSuggestionPills,
  TrSuggestionPopover,
  BubbleRenderers,
} from '@opentiny/tiny-robot'
import { IconSparkles } from '@opentiny/tiny-robot-svgs'
import AttachmentsScenario from '../scenarios/AttachmentsScenario.vue'
import {
  MOCK_ATTACHMENTS,
  MOCK_AVATAR_AI,
  MOCK_AVATAR_USER,
  MOCK_BUBBLE_BASIC,
  MOCK_PREVIEW_IMAGE,
  MOCK_BUBBLE_MARKDOWN,
  MOCK_BUBBLE_TOOL_CALLS,
  MOCK_DROPDOWN_ITEMS,
  MOCK_SUGGESTION_PILLS,
  MOCK_SUGGESTION_POPOVER_DATA,
} from './mockData'

defineProps<{
  component: string
  scenario: string
}>()

const senderText = ref('请帮我对比 Vue 3 与 React 18 在深色主题下的边框对比度。')
const visualSpeechHandler: SpeechHandler = {
  isSupported: () => true,
  start: ({ onStart }) => onStart(),
  stop: () => undefined,
}
const markdownContentRenderer = markRaw(BubbleRenderers.Markdown)
const errorBubbleRenderer = markRaw(BubbleRenderers.Error)

const aiAvatar = h('img', {
  src: MOCK_AVATAR_AI,
  alt: 'AI',
  style: { width: '32px', height: '32px', borderRadius: '50%' },
})

const userAvatar = h('img', {
  src: MOCK_AVATAR_USER,
  alt: 'User',
  style: { width: '32px', height: '32px', borderRadius: '50%' },
})

const mixedMessages = [
  { role: 'user', content: '请预览封面和标题。' },
  {
    role: 'assistant',
    content: [
      { type: 'image_url', image_url: { url: MOCK_PREVIEW_IMAGE }, text: '封面预览' },
      { type: 'text', text: '春季旅行指南' },
    ],
  },
]
const bubbleRoles = {
  user: { placement: 'end' as const, avatar: userAvatar },
  assistant: { placement: 'start' as const, avatar: aiAvatar },
}
</script>

<template>
  <section v-if="component === 'bubble'" class="visual-stage-box">
    <TrBubbleProvider
      :fallback-content-renderer="scenario === 'markdown-code' ? markdownContentRenderer : undefined"
      :error-renderer="errorBubbleRenderer"
    >
      <TrBubbleList v-if="scenario === 'basic-roles'" :messages="MOCK_BUBBLE_BASIC" />
      <TrBubbleList
        v-else-if="scenario === 'mixed-roles'"
        :messages="mixedMessages"
        :role-configs="bubbleRoles"
        content-render-mode="split"
      />
      <TrBubble
        v-else-if="scenario === 'reasoning'"
        role="assistant"
        reasoning_content="整理本周日程，核对会议时间。"
        content="周三下午可以安排会议。"
      />
      <TrBubble
        v-else-if="scenario === 'multipart'"
        role="assistant"
        content-render-mode="split"
        reasoning_content="先核对会议室的可用时段。"
        :tool_calls="[{ id: 'rooms', type: 'function', function: { name: '查找会议室', arguments: '{}' } }]"
        :state="{ toolCall: { rooms: { status: 'success' } }, error: '邀请发送失败，请重试。' }"
        :content="[
          { type: 'text', text: '周三下午有空闲会议室。' },
          { type: 'text', text: '已预订三楼会议室。' },
        ]"
      >
        <template #content-footer="{ contentIndex }">
          <small>{{ contentIndex === 0 ? '查询结果' : '预订结果' }}</small>
        </template>
      </TrBubble>
      <TrBubble
        v-else-if="scenario === 'approval'"
        role="assistant"
        content="是否允许检查样式包？"
        :tool_calls="MOCK_BUBBLE_TOOL_CALLS.tool_calls"
        :state="{ toolCall: { call_styles_01: { status: 'awaiting-approval', open: true } } }"
      />
      <TrBubble
        v-else-if="scenario === 'ask-user'"
        role="assistant"
        :content="[
          {
            type: 'ask_user',
            id: 'schedule',
            heading: '安排会议',
            questions: [
              {
                id: 'time',
                question: '请选择会议时间',
                options: [{ label: '周三下午' }, { label: '周四上午' }],
                multiSelect: false,
                allowCustom: false,
              },
            ],
          },
        ]"
      />
      <TrBubble
        v-else-if="scenario === 'markdown-code'"
        role="assistant"
        placement="start"
        :avatar="aiAvatar"
        :content="MOCK_BUBBLE_MARKDOWN"
      />
      <TrBubble
        v-else-if="scenario === 'tool-call'"
        v-bind="MOCK_BUBBLE_TOOL_CALLS"
        placement="start"
        :avatar="aiAvatar"
      />
      <div v-else class="visual-stage-stack">
        <TrBubble role="assistant" placement="start" :avatar="aiAvatar" loading content="" />
        <TrBubble
          role="assistant"
          placement="start"
          :avatar="aiAvatar"
          content=""
          :state="{ error: { message: '模型响应超时，请稍后重试。', code: 'ERR_TIMEOUT' } }"
        />
      </div>
    </TrBubbleProvider>
  </section>

  <section v-else-if="component === 'sender'" class="visual-stage-box">
    <TrSender v-if="scenario === 'default'" placeholder="请输入你的问题，按 Enter 发送..." />
    <TrSender
      v-else-if="scenario === 'multiline-actions'"
      v-model="senderText"
      mode="multiple"
      :max-length="200"
      show-word-limit
      clearable
    >
      <template #footer>
        <span class="demo-output">深度思考</span>
      </template>
      <template #footer-right>
        <button type="button" class="demo-output">联网搜索</button>
      </template>
    </TrSender>
    <TrSender v-else-if="scenario === 'disabled'" model-value="当前会话为只读归档状态" disabled />
    <TrSender v-else-if="scenario === 'loading'" model-value="正在生成回答..." loading />
    <div v-else-if="scenario === 'action-states'" class="visual-stage-stack" style="width: 480px">
      <TrSender model-value="附件和禁用操作">
        <template #actions-inline>
          <UploadButton aria-label="上传附件" />
          <UploadButton disabled aria-label="禁用上传" />
        </template>
      </TrSender>
      <TrSender model-value="语音输入草稿">
        <template #actions-inline>
          <div role="group" aria-label="语音输入">
            <VoiceButton :speech-config="{ customHandler: visualSpeechHandler }">
              <template #recording-overlay="{ isRecording }">
                <span v-if="isRecording">录制中</span>
              </template>
            </VoiceButton>
          </div>
        </template>
      </TrSender>
    </div>
    <TrSender v-else v-model="senderText" mode="multiple">
      <template #header>
        <div class="visual-stage-row" style="font-size: 12px; color: var(--tr-text-secondary)">
          <span>已引用文件：packages/styles/src/tokens/variables.css</span>
        </div>
      </template>
      <template #footer>
        <span class="demo-badge">已接入 MCP</span>
      </template>
    </TrSender>
  </section>

  <section v-else-if="component === 'attachments'" class="visual-stage-box">
    <AttachmentsScenario v-if="scenario === 'no-wrap-end'" visual />
    <TrAttachments v-else :items="MOCK_ATTACHMENTS" wrap />
  </section>

  <section v-else-if="component === 'suggestion-pills'" class="visual-stage-box">
    <TrSuggestionPills v-if="scenario === 'default'" show-all-button-on="always">
      <TrSuggestionPillButton v-for="(item, index) in MOCK_SUGGESTION_PILLS" :key="index" :item="item" />
    </TrSuggestionPills>
    <TrSuggestionPills v-else :show-all="true" show-all-button-on="always">
      <TrSuggestionPillButton v-for="(item, index) in MOCK_SUGGESTION_PILLS" :key="index" :item="item" />
    </TrSuggestionPills>
  </section>

  <section v-else-if="component === 'suggestion-popover'" class="visual-stage-box" style="min-height: 460px">
    <TrSuggestionPopover
      v-if="scenario === 'open-list'"
      :data="MOCK_SUGGESTION_POPOVER_DATA"
      :icon="IconSparkles"
      title="推荐指令"
      trigger="manual"
      :show="true"
      selected-group="quality"
      append-to="#visual-popover-host"
    >
      <template #trigger>
        <button type="button">打开推荐指令</button>
      </template>
    </TrSuggestionPopover>
    <TrSuggestionPopover
      v-else
      :data="[]"
      :icon="IconSparkles"
      title="推荐指令（空态）"
      trigger="manual"
      :show="true"
      append-to="#visual-popover-host"
    >
      <template #trigger>
        <button type="button">打开空态指令</button>
      </template>
    </TrSuggestionPopover>
    <div id="visual-popover-host" style="position: relative; margin-top: 12px" />
  </section>

  <section v-else-if="component === 'dropdown-menu'" class="visual-stage-box" style="min-height: 260px">
    <TrDropdownMenu :items="MOCK_DROPDOWN_ITEMS" trigger="manual" :show="true" append-to="#visual-dropdown-host">
      <template #trigger>
        <button type="button">更多操作</button>
      </template>
    </TrDropdownMenu>
    <div id="visual-dropdown-host" style="position: relative; margin-top: 8px" />
  </section>
</template>
