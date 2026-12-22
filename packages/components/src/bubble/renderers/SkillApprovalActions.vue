<script setup lang="ts">
import type { BubbleEvent } from '../index.type'
import type { SkillCall } from '../skillActivity'
import ToolApprovalActions from './ToolApprovalActions.vue'

defineProps<{ approvals: (Pick<SkillCall, 'key' | 'messageIndex' | 'call' | 'name'> & { label: string })[] }>()
defineEmits<{ 'bubble-event': [event: BubbleEvent & { messageIndex: number; contentIndex: number }] }>()
</script>

<template>
  <div class="approvals">
    <div v-for="approval in approvals" :key="approval.key" role="group" :aria-label="approval.label">
      <div v-if="approvals.length > 1 || approval.name === 'list_skill_files'" class="approval-label">
        {{ approval.label }}
      </div>
      <ToolApprovalActions
        @action="
          (action) =>
            $emit('bubble-event', {
              name: `tool-call:${action}`,
              payload: { toolCallId: approval.call.id },
              messageIndex: approval.messageIndex,
              contentIndex: 0,
            })
        "
      />
    </div>
  </div>
</template>

<style scoped lang="less">
.approvals {
  display: grid;
  gap: var(--tr-bubble-skill-step-gap, 8px);
  padding: 0 var(--tr-bubble-skill-padding, 12px) var(--tr-bubble-skill-padding, 12px);
  padding-inline-start: calc(
    var(--tr-bubble-skill-padding, 12px) + var(--tr-bubble-skill-icon-size, 20px) + var(--tr-bubble-skill-icon-gap, 8px)
  );
}

.approval-label {
  margin-block-end: 4px;
  color: var(--tr-bubble-skill-secondary-color, var(--tr-text-secondary));
  overflow-wrap: anywhere;
}
</style>
