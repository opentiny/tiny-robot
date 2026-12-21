<script setup lang="ts">
defineProps<{ text: string }>()
</script>

<template>
  <span class="pg-icon-tooltip" aria-hidden="true">{{ text }}</span>
</template>

<style>
.pg-icon-tooltip {
  position: absolute;
  z-index: 3;
  inset-block-start: calc(100% + 6px);
  inset-inline-end: 0;
  visibility: hidden;
  padding: 4px 8px;
  border-radius: 5px;
  background: var(--ink);
  color: var(--surface);
  font:
    500 12px/1.5 system-ui,
    sans-serif;
  white-space: nowrap;
  pointer-events: none;
}
:focus-visible:not([aria-expanded='true']) > .pg-icon-tooltip {
  visibility: visible;
}
@media (hover: hover) {
  :hover:not(:disabled, [aria-expanded='true']) > .pg-icon-tooltip {
    visibility: visible;
    transition: visibility 0s 350ms;
  }
}
</style>
