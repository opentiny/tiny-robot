<script setup lang="ts">
import { useDraggable } from '@vueuse/core'
import { computed, shallowRef } from 'vue'
import { useLayoutContext } from '../composables/useLayoutContext'
import type { LayoutFloatingDragPosition } from '../internal.type'

defineOptions({
  name: 'FloatingDragBar',
})

interface FloatingDragBarProps {
  x: number
  y: number
  canDrag: boolean
}

const props = defineProps<FloatingDragBarProps>()

const emit = defineEmits<{
  (event: 'drag-start', value: LayoutFloatingDragPosition): void
  (event: 'drag', value: LayoutFloatingDragPosition): void
  (event: 'drag-end', value: LayoutFloatingDragPosition): void
}>()

const dragBarEl = shallowRef<HTMLElement | null>(null)

const { rootEl } = useLayoutContext()
const isDraggable = computed(() => props.canDrag)

const { isDragging } = useDraggable(rootEl, {
  handle: dragBarEl,
  initialValue: { x: props.x, y: props.y },
  preventDefault: true,
  buttons: [0],
  disabled: computed(() => !isDraggable.value),
  onStart: (position) => {
    emit('drag-start', position)
  },
  onMove: (position) => {
    emit('drag', position)
  },
  onEnd: (position) => {
    emit('drag-end', position)
  },
})

const dragBarClass = computed(() => ({
  'tr-layout__drag-bar--draggable': isDraggable.value,
  'tr-layout__drag-bar--dragging': isDragging.value,
}))
</script>

<template>
  <div ref="dragBarEl" class="tr-layout__drag-bar" :class="dragBarClass" data-tr-layout-drag-handle />
</template>
