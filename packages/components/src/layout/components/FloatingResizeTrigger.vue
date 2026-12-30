<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { usePointerDrag } from '../composables/usePointerDrag'
import type { LayoutFloatingResizeHandle } from '../index.type'
import { lockBodyDragInteraction } from '../utils/domInteraction'

defineOptions({
  name: 'FloatingResizeTrigger',
})

type ResizeCursorDirection = 'ns' | 'ew' | 'nesw' | 'nwse'

const HANDLE_RESIZE_CURSOR = {
  s: 'ns',
  e: 'ew',
  w: 'ew',
  ne: 'nesw',
  sw: 'nesw',
  nw: 'nwse',
  se: 'nwse',
} satisfies Record<LayoutFloatingResizeHandle, ResizeCursorDirection>

interface FloatingResizeTriggerProps {
  handle: LayoutFloatingResizeHandle
  active: boolean
}

const props = defineProps<FloatingResizeTriggerProps>()

const emit = defineEmits<{
  (event: 'resize-start', handle: LayoutFloatingResizeHandle): void
  (event: 'resize', handle: LayoutFloatingResizeHandle, deltaX: number, deltaY: number): void
  (event: 'resize-end', handle: LayoutFloatingResizeHandle, deltaX: number, deltaY: number): void
}>()

interface FloatingResizeState {
  startX: number
  startY: number
  lastPointerX: number
  lastPointerY: number
  releaseBodyInteraction: () => void
}

const triggerRef = shallowRef<HTMLElement | null>(null)

const triggerClass = computed(() => [
  `tr-layout__floating-resize-trigger--${props.handle}`,
  `tr-layout__floating-resize-trigger--${resolveResizeDirection(props.handle)}`,
  {
    'is-active': props.active,
  },
])

usePointerDrag<FloatingResizeState>(triggerRef, {
  onStart: (event) => {
    const handleEl = event.currentTarget instanceof HTMLElement ? event.currentTarget : null

    if (!handleEl) {
      return null
    }

    event.preventDefault()
    const bodyEl = handleEl.ownerDocument.body

    const state = {
      startX: event.clientX,
      startY: event.clientY,
      lastPointerX: event.clientX,
      lastPointerY: event.clientY,
      releaseBodyInteraction: lockBodyDragInteraction(bodyEl, `${resolveResizeDirection(props.handle)}-resize`),
    }

    emit('resize-start', props.handle)

    return state
  },
  onMove: (state, event) => {
    if (event.clientX === state.lastPointerX && event.clientY === state.lastPointerY) {
      return
    }

    emitResize(state, event.clientX, event.clientY)
  },
  onEnd: (state) => {
    state.releaseBodyInteraction()
    emitResizeEnd(state)
  },
})

function resolveResizeDirection(handle: LayoutFloatingResizeHandle): ResizeCursorDirection {
  return HANDLE_RESIZE_CURSOR[handle]
}

function resolveResizeDelta(state: FloatingResizeState, pointerX: number, pointerY: number): [number, number] {
  const deltaX = pointerX - state.startX
  const deltaY = pointerY - state.startY

  return [deltaX, deltaY]
}

function emitResize(state: FloatingResizeState, pointerX: number, pointerY: number): void {
  const [deltaX, deltaY] = resolveResizeDelta(state, pointerX, pointerY)

  state.lastPointerX = pointerX
  state.lastPointerY = pointerY

  emit('resize', props.handle, deltaX, deltaY)
}

function emitResizeEnd(state: FloatingResizeState): void {
  const [deltaX, deltaY] = resolveResizeDelta(state, state.lastPointerX, state.lastPointerY)

  emit('resize-end', props.handle, deltaX, deltaY)
}
</script>

<template>
  <div
    ref="triggerRef"
    class="tr-layout__floating-resize-trigger"
    :class="triggerClass"
    :data-tr-layout-resize-handle="handle"
    aria-hidden="true"
  >
    <span class="tr-layout__floating-resize-trigger-indicator" aria-hidden="true" />
  </div>
</template>
