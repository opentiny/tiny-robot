const n=`<template>
  <div class="ask-user-demo">
    <div class="ask-user-demo__controls">
      <TinyButton size="small" :reset-time="0" :disabled="!canRelaunch" @click="relaunchInteraction">
        再次发起
      </TinyButton>
    </div>
    <TrBubble v-bind="message" @state-change="handleStateChange" />
  </div>
</template>

<script setup lang="ts">
import { TrBubble, type AskUserContent, type AskUserState, type BubbleMessage } from '@opentiny/tiny-robot'
import { TinyButton } from '@opentiny/vue'
import { computed, reactive } from 'vue'

const message = reactive<
  BubbleMessage<
    AskUserContent[],
    { askUser?: AskUserState; toolCall?: Record<string, { status: 'awaiting-approval' }> }
  >
>({
  role: 'assistant',
  tool_calls: [
    {
      id: 'call-release-environment',
      type: 'function',
      function: {
        name: 'ask_user',
        arguments: JSON.stringify({
          heading: '选择或自定义发布环境',
          questions: [
            {
              id: 'environment',
              question: '请选择发布环境；如果候选项不合适，也可以输入其他环境。',
              options: [
                { label: '预发布环境', description: '先完成验证' },
                { label: '生产环境', description: '直接影响线上用户' },
              ],
              multiSelect: false,
              allowCustom: true,
            },
          ],
        }),
      },
    },
  ],
  state: { toolCall: { 'call-release-environment': { status: 'awaiting-approval' } } },
})

const handleStateChange = (payload: { key: string; value: unknown }) => {
  message.state = { ...message.state, [payload.key]: payload.value }
}

const canRelaunch = computed(() => message.state?.askUser?.status === 'submitted')
let interactionSequence = 1

const relaunchInteraction = () => {
  const toolCall = message.tool_calls?.[0]
  if (!toolCall) return

  toolCall.id = \`call-release-environment-\${++interactionSequence}\`
  message.state = { toolCall: { [toolCall.id]: { status: 'awaiting-approval' } } }
}
<\/script>

<style scoped>
.ask-user-demo__controls {
  display: flex;
  justify-content: flex-start;
  margin-bottom: 8px;
}
</style>
`;export{n as default};
