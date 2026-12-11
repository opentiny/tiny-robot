<script setup lang="ts">
import {
  IconArrowDown,
  IconCancelled,
  IconCheck,
  IconError,
  IconLoading,
  IconSkill,
  IconWarning,
} from '@opentiny/tiny-robot-svgs'
import { computed, ref } from 'vue'
import { useBubbleStore } from '../composables'
import type { BubbleEvent } from '../index.type'
import { getSkillCallNames, getSkillStep, summarizeSkillSteps, type SkillActivityEntry } from '../skillActivity'
import SkillApprovalActions from './SkillApprovalActions.vue'
import SkillThought from './SkillThought.vue'
import SkillTitle from './SkillTitle.vue'

const props = defineProps<{ entries: SkillActivityEntry[]; inProgress?: boolean; ended?: boolean }>()
const emit = defineEmits<{ 'bubble-event': [event: BubbleEvent & { messageIndex: number; contentIndex: number }] }>()

const open = ref(false)
const titleFocused = ref(false)
const store = useBubbleStore<{ toolCallResults?: Record<string, string> }>()
const rows = computed(() =>
  props.entries.map((entry) =>
    'reasoning' in entry ? entry : { ...entry, ...getSkillStep(entry, store.toolCallResults?.[entry.call.id]) },
  ),
)
const approvals = computed(() => rows.value.filter((row) => 'kind' in row && row.kind === 'approval'))
const thinkingKey = computed(() => {
  const latest = props.entries.at(-1)
  return props.inProgress && latest && 'reasoning' in latest && latest.thinking ? latest.key : undefined
})
const summary = computed(() => {
  if (thinkingKey.value && !approvals.value.length) return '正在思考'
  return summarizeSkillSteps(
    rows.value.filter((row) => 'kind' in row),
    props.inProgress ?? false,
  )
})
const hasRunningStep = computed(() => rows.value.some((row) => 'kind' in row && row.kind === 'running'))
const showLoadingIcon = computed(() => hasRunningStep.value || (!props.ended && !approvals.value.length))
const titleNames = computed(() => {
  const names = props.entries.flatMap((entry) =>
    'call' in entry ? getSkillCallNames(entry.call, store.toolCallResults?.[entry.call.id]) : [],
  )
  return props.ended && !hasRunningStep.value && !approvals.value.length ? [...new Set(names)] : names.slice(-1)
})

function trackTitleFocus(event: FocusEvent) {
  titleFocused.value = event.currentTarget instanceof HTMLElement && event.currentTarget.matches(':focus-visible')
}

const icons = {
  approval: IconWarning,
  done: IconCheck,
  failed: IconError,
  running: IconLoading,
  stopped: IconCancelled,
  pending: IconLoading,
}
</script>

<template>
  <div class="tr-bubble__skill-activity">
    <button
      type="button"
      class="header"
      :aria-expanded="open"
      @click="open = !open"
      @focus="trackTitleFocus"
      @blur="titleFocused = false"
    >
      <component
        :is="showLoadingIcon ? IconLoading : IconSkill"
        class="skill-icon"
        :class="{ running: showLoadingIcon }"
        aria-hidden="true"
      />
      <SkillTitle :names="titleNames" :focused="titleFocused" />
      <span class="summary" :title="summary" aria-live="polite">{{ summary }}</span>
      <IconArrowDown aria-hidden="true" class="chevron" :class="{ collapsed: !open }" />
    </button>
    <SkillApprovalActions v-if="approvals.length" :approvals="approvals" @bubble-event="emit('bubble-event', $event)" />
    <ol v-if="open" class="steps" role="list" aria-label="Skill 调用步骤" tabindex="0">
      <li v-for="row in rows" :key="row.key">
        <SkillThought v-if="'reasoning' in row" :text="row.reasoning" :thinking="row.key === thinkingKey" />
        <div v-else class="step">
          <component :is="icons[row.kind]" class="step-icon" :class="row.kind" aria-hidden="true" />
          <div class="step-content">
            <div>{{ row.label }}</div>
            <div v-if="row.detail" class="detail">{{ row.detail }}</div>
          </div>
        </div>
      </li>
    </ol>
  </div>
</template>

<style scoped lang="less">
.tr-bubble__skill-activity {
  max-width: var(--tr-bubble-skill-max-width, var(--tr-bubble-tool-call-max-width, 100%));
  min-width: min(100%, var(--tr-bubble-skill-min-width, var(--tr-bubble-tool-call-min-width, 0px)));
  border-radius: var(--tr-bubble-skill-border-radius, 12px);
  background: var(--tr-bubble-skill-bg, var(--tr-bubble-tool-call-bg));
  color: var(--tr-bubble-skill-color, var(--tr-text-primary));
  font-size: var(--tr-bubble-skill-font-size, 14px);
}

.header {
  display: flex;
  align-items: center;
  gap: var(--tr-bubble-skill-icon-gap, 8px);
  width: 100%;
  box-sizing: border-box;
  padding: var(--tr-bubble-skill-padding, 12px);
  border: 0;
  border-radius: inherit;
  color: inherit;
  background: transparent;
  font: inherit;
  line-height: 24px;
  text-align: start;
  cursor: pointer;

  &:focus-visible {
    outline: 2px solid currentColor;
    outline-offset: -2px;
  }
}

.skill-icon,
.chevron,
.step-icon {
  flex: none;
  color: var(--tr-bubble-skill-secondary-color, var(--tr-text-secondary));
  font-size: var(--tr-bubble-skill-icon-size, 16px);
}

.skill-icon {
  font-size: var(--tr-bubble-skill-icon-size, 20px);

  &.running {
    color: #898989;
  }
}

// Share the available width 2:3 when both texts overflow. Short text takes only its intrinsic width.
.title {
  flex: 2 1 0px;
  min-width: 2.5em;
  max-width: max-content;
}

.summary {
  flex: 3 1 0px;
  min-width: 0;
  max-width: max-content;
  margin-inline-start: auto;
  overflow: hidden;
  color: var(--tr-bubble-skill-secondary-color, var(--tr-text-secondary));
  text-align: end;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.chevron.collapsed {
  transform: rotate(-90deg);
}

.steps {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--tr-bubble-skill-step-gap, 8px);
  margin: 0 var(--tr-bubble-skill-padding, 12px);
  padding: 10px 0 var(--tr-bubble-skill-padding, 12px);
  border-block-start: 1px solid var(--tr-bubble-skill-divider-color, var(--tr-border-color-default));
  max-block-size: var(--tr-bubble-skill-steps-max-height, 240px);
  overflow-y: auto;
  list-style: none;
  line-height: 20px;
}

.step {
  display: flex;
  gap: var(--tr-bubble-skill-icon-gap, 8px);
}

.step-content {
  min-width: 0;
  overflow-wrap: anywhere;
}

.step-icon {
  margin-block-start: calc((1lh - var(--tr-bubble-skill-icon-size, 16px)) / 2);

  &.failed {
    color: var(--tr-color-error);
  }
}

.running,
.pending {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .running,
  .pending {
    animation: none;
  }
}

.detail {
  color: var(--tr-bubble-skill-secondary-color, var(--tr-text-secondary));
  font-size: 13px;
  overflow-wrap: anywhere;
}
</style>
