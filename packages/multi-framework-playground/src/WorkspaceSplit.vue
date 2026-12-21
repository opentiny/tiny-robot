<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, shallowRef } from 'vue'

const grid = shallowRef<HTMLElement>()
const width = shallowRef(0)
const preferred = shallowRef(56)
const mobilePanel = shallowRef<'source' | 'preview'>('preview')
const dragging = shallowRef(false)
const minimum = computed(() => Math.min(40, Math.ceil((224 / (width.value || 1)) * 100)))
const maximum = computed(() => 100 - minimum.value)
const split = computed(() => Math.min(maximum.value, Math.max(minimum.value, preferred.value)))
let observer: ResizeObserver | undefined
let offset = 0

function startDrag(event: PointerEvent) {
  if (event.button !== 0 || !event.isPrimary) return
  const handle = event.currentTarget as HTMLElement
  offset = event.clientX - handle.getBoundingClientRect().left
  handle.setPointerCapture(event.pointerId)
  dragging.value = true
}

function moveDrag(event: PointerEvent) {
  if (!dragging.value || !event.isPrimary || !grid.value) return
  const left = event.clientX - grid.value.getBoundingClientRect().left - offset
  preferred.value = Math.min(maximum.value, Math.max(minimum.value, (left / width.value) * 100))
}

function endDrag() {
  dragging.value = false
}

function adjustWithKey(event: KeyboardEvent) {
  const positions: Record<string, number> = {
    ArrowLeft: split.value - 2,
    ArrowRight: split.value + 2,
    Home: minimum.value,
    End: maximum.value,
  }
  if (!Object.hasOwn(positions, event.key)) return
  event.preventDefault()
  preferred.value = Math.min(maximum.value, Math.max(minimum.value, positions[event.key]))
}

function showSource() {
  mobilePanel.value = 'source'
}

onMounted(() => {
  if (!grid.value) return
  observer = new ResizeObserver(([entry]) => {
    width.value = Math.max(1, entry.contentRect.width - 10)
  })
  observer.observe(grid.value)
})
onBeforeUnmount(() => observer?.disconnect())
defineExpose({ showSource })
</script>

<template>
  <div class="workspace-shell">
    <div class="mobile-panels" role="group" aria-label="工作区视图">
      <button type="button" :aria-pressed="mobilePanel === 'source'" @click="showSource">源码</button>
      <button type="button" :aria-pressed="mobilePanel === 'preview'" @click="mobilePanel = 'preview'">预览</button>
    </div>
    <div
      ref="grid"
      class="workspace"
      :class="{ dragging }"
      :data-panel="mobilePanel"
      :style="{ '--source-share': split / 100 }"
    >
      <slot name="source" />
      <div
        class="splitter"
        role="separator"
        tabindex="0"
        aria-label="调整源码和预览宽度"
        aria-orientation="vertical"
        aria-controls="playground-editor"
        :aria-valuemin="minimum"
        :aria-valuemax="maximum"
        :aria-valuenow="Math.round(split)"
        @keydown="adjustWithKey"
        @pointerdown="startDrag"
        @pointermove="moveDrag"
        @pointercancel="endDrag"
        @lostpointercapture="endDrag"
      />
      <slot name="preview" />
    </div>
  </div>
</template>

<style scoped>
.workspace-shell {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}
.workspace {
  display: grid;
  grid-template-columns: minmax(0, calc((100% - 10px) * var(--source-share))) 10px minmax(0, 1fr);
  grid-template-rows: minmax(0, 1fr);
  flex: 1;
  min-height: 0;
}
.splitter {
  position: relative;
  cursor: col-resize;
  touch-action: none;
}
.splitter::before {
  position: absolute;
  inset: 0 4px 0 5px;
  background: var(--line);
  content: '';
}
.splitter::after {
  position: absolute;
  top: calc(50% - 12px);
  left: 3px;
  width: 4px;
  height: 24px;
  border-radius: 2px;
  background: var(--muted);
  content: '';
}
.workspace.dragging,
.workspace.dragging :slotted(*) {
  cursor: col-resize;
  user-select: none;
}
.workspace.dragging :deep(iframe) {
  pointer-events: none;
}
.splitter:is(:hover, :focus-visible)::before,
.splitter:is(:hover, :focus-visible)::after,
.dragging .splitter::before,
.dragging .splitter::after {
  background: var(--accent);
}
.splitter:is(:hover, :focus-visible)::before,
.dragging .splitter::before {
  inset-inline: 4px;
}
.splitter:focus-visible {
  outline: 2px solid var(--pg-focus-ring);
  outline-offset: -2px;
}
.mobile-panels {
  display: none;
}
@media (max-width: 760px) {
  .mobile-panels {
    display: grid;
    grid-template-columns: 1fr 1fr;
    border-block-end: 1px solid var(--line);
  }
  .mobile-panels button {
    min-height: 44px;
    border: 0;
    background: var(--canvas);
    color: var(--pg-tab-text);
    font: inherit;
    cursor: pointer;
  }
  .mobile-panels button[aria-pressed='true'] {
    box-shadow: inset 0 -2px var(--pg-tab-selected-indicator);
    color: var(--pg-tab-selected-text);
    background: var(--pg-tab-selected-bg);
    font-weight: 650;
  }
  .workspace {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: minmax(0, 1fr);
  }
  .splitter,
  .workspace[data-panel='preview'] :slotted(.editor),
  .workspace[data-panel='source'] :slotted(.preview) {
    display: none;
  }
}
</style>
