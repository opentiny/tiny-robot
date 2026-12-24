<script setup lang="ts">
import IconTooltip from './IconTooltip.vue'

defineProps<{
  sharing: boolean
}>()

defineEmits<{
  share: []
}>()
</script>

<template>
  <!-- Lucide icons. See public/LICENSE.lucide. -->
  <div class="context-actions" role="group" aria-label="版本与分享">
    <slot />
    <button class="context-action" type="button" aria-label="复制分享链接" :disabled="sharing" @click="$emit('share')">
      <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24">
        <circle cx="18" cy="5" r="3" />
        <circle cx="6" cy="12" r="3" />
        <circle cx="18" cy="19" r="3" />
        <line x1="8.59" x2="15.42" y1="13.51" y2="17.49" />
        <line x1="15.41" x2="8.59" y1="6.51" y2="10.49" />
      </svg>
      <IconTooltip text="复制分享链接" />
    </button>
  </div>
</template>

<style scoped>
.context-actions {
  display: flex;
  flex: none;
  flex-wrap: wrap;
  max-inline-size: 100%;
  gap: 8px 16px;
  margin-inline-start: auto;
}
.context-action {
  position: relative;
  display: grid;
  place-items: center;
  inline-size: 32px;
  block-size: 32px;
  padding: 0;
  border: 1px solid var(--pg-icon-button-border);
  border-radius: 7px;
  background: var(--pg-icon-button-bg);
  color: var(--pg-icon-button-text);
  cursor: pointer;
}
.context-action:is(:focus-visible, :hover):not(:disabled) {
  border-color: var(--pg-icon-button-hover-border);
  background: var(--pg-icon-button-hover-bg);
  color: var(--pg-icon-button-hover-text);
}
.context-action:disabled {
  cursor: wait;
  opacity: 0.55;
}
.context-action svg {
  width: 18px;
  height: 18px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}
@media (max-width: 540px) {
  .context-actions:has(.runtime-field + .runtime-field) {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: 6px 10px;
  }
  .context-actions:has(.runtime-field + .runtime-field) .context-action {
    grid-column: 2;
    grid-row: 1 / 3;
  }
}
@media (pointer: coarse) {
  .context-action {
    inline-size: 44px;
    block-size: 44px;
  }
}
</style>
