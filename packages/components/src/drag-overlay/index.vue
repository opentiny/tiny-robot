<script setup lang="ts">
import { computed, shallowRef, watch, type CSSProperties } from 'vue'
import { observeDragOverlay, type DragOverlayPosition } from '@opentiny/tiny-robot-core/dom'
import '@opentiny/tiny-robot-styles/drag-overlay.css'
import type { DragOverlayProps } from './index.type'

const props = defineProps<DragOverlayProps>()
const position = shallowRef<DragOverlayPosition>()

watch(
  () => props.isDragging && props.dragTarget,
  (target, _, onCleanup) => {
    position.value = undefined
    if (target) onCleanup(observeDragOverlay(target, (value) => (position.value = value)))
  },
  { immediate: true, flush: 'post' },
)

const overlayStyle = computed((): CSSProperties => position.value ?? { display: 'none' })
</script>

<template>
  <Transition name="tr-drag-overlay-fade">
    <div v-if="isDragging" :class="['tr-drag-overlay', { fullscreen: fullscreen }]" :style="overlayStyle">
      <slot name="overlay" :is-dragging="isDragging">
        <div class="tr-drag-overlay__content">
          <div class="tr-drag-overlay__icon">
            <img src="../assets/svgs/add-file.svg" alt="上传文件" />
          </div>
          <div class="tr-drag-overlay__text">
            <div class="tr-drag-overlay__title">
              {{ overlayTitle }}
            </div>
            <div class="tr-drag-overlay__description">
              <span v-for="(line, index) in overlayDescription" :key="index">
                {{ line }}
              </span>
            </div>
          </div>
        </div>
      </slot>
    </div>
  </Transition>
</template>
