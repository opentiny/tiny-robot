<script setup lang="ts">
import { ref, computed } from 'vue'
import AsideResizeTrigger from './AsideResizeTrigger.vue'
import type { LayoutAsideResizeDetail } from '../index.type'
import type { LayoutAsideState } from '../internal.type'

defineOptions({
  name: 'LayoutAsideContent',
})

interface LayoutAsideContentProps {
  panel: LayoutAsideState
  oppositeDockWidth: number
}

const asideRef = ref<HTMLElement | null>(null)
const props = defineProps<LayoutAsideContentProps>()

const emit = defineEmits<{
  (event: 'width-change', value: number): void
  (event: 'aside-resize-start', value: LayoutAsideResizeDetail): void
  (event: 'aside-resize-end', value: LayoutAsideResizeDetail): void
}>()

const asideClass = computed(() => [
  `tr-layout__aside--${props.panel.side}`,
  `tr-layout__aside--effect-${props.panel.collapseEffect.value}`,
  {
    'tr-layout__aside--dock': props.panel.isDock.value,
    'tr-layout__aside--drawer': props.panel.isDrawer.value,
    'tr-layout__aside--expanded': props.panel.isOpen.value,
    'tr-layout__aside--rail': props.panel.isRail.value,
    'tr-layout__aside--hidden': props.panel.isHidden.value,
  },
])
</script>

<template>
  <aside ref="asideRef" class="tr-layout__aside" :class="asideClass" :inert="props.panel.isHidden.value || undefined">
    <AsideResizeTrigger
      v-if="panel.canResize.value"
      :side="panel.side"
      :aside-el="asideRef"
      :min-width="panel.minExpandedWidth.value"
      :max-width="panel.maxExpandedWidth.value"
      :opposite-dock-width="oppositeDockWidth"
      @width-change="emit('width-change', $event)"
      @aside-resize-start="emit('aside-resize-start', $event)"
      @aside-resize-end="emit('aside-resize-end', $event)"
    />
    <div class="tr-layout__aside-mask">
      <div class="tr-layout__aside-body">
        <slot />
      </div>
    </div>
  </aside>
</template>
