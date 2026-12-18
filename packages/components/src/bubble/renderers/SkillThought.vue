<script setup lang="ts">
import { IconArrowDown, IconAtom } from '@opentiny/tiny-robot-svgs'
import { computed, ref } from 'vue'
import { useStableId } from '../../shared/composables'

const props = defineProps<{ text: string; thinking?: boolean }>()
const open = ref(false)
const detailId = useStableId()
const status = computed(() => (props.thinking ? '正在思考' : '已思考'))
</script>

<template>
  <div class="thought">
    <button
      type="button"
      class="thought-toggle"
      :aria-expanded="open"
      :aria-controls="detailId"
      :aria-label="`${status}，${open ? '收起思考' : '展开思考'}`"
      @click="open = !open"
    >
      <IconAtom class="thought-icon" aria-hidden="true" />
      <span class="thought-status">{{ status }}</span>
      <span v-if="!open" class="thought-line">{{ text }}</span>
      <IconArrowDown class="thought-chevron" :class="{ collapsed: !open }" aria-hidden="true" />
    </button>
    <p v-show="open" :id="detailId" class="thought-detail">{{ text }}</p>
  </div>
</template>

<style scoped>
.thought {
  min-width: 0;
  color: var(--tr-bubble-skill-secondary-color, var(--tr-text-secondary));
}

.thought-toggle {
  display: flex;
  width: 100%;
  min-width: 0;
  align-items: center;
  gap: var(--tr-bubble-skill-icon-gap, 8px);
  padding: 0;
  border: 0;
  border-radius: 2px;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: start;
  cursor: pointer;
}

.thought-toggle:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: 2px;
}

.thought-line {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.thought-status {
  flex: none;
  white-space: nowrap;
}

.thought-icon,
.thought-chevron {
  flex: none;
  inline-size: var(--tr-bubble-skill-icon-size, 16px);
  block-size: var(--tr-bubble-skill-icon-size, 16px);
}

.thought-chevron {
  margin-inline-start: auto;
}

.thought-chevron.collapsed {
  transform: rotate(-90deg);
}

.thought-detail {
  margin: 4px 0;
  margin-inline-start: var(--tr-bubble-skill-icon-size, 16px);
  padding-inline: max(0px, calc(var(--tr-bubble-skill-icon-gap, 8px) - 1px)) 6px;
  border-inline-start: 1px solid var(--tr-bubble-skill-divider-color, var(--tr-border-color-default));
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
</style>
