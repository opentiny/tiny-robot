<script setup lang="ts">
import { computed } from 'vue'
import { DEFAULT_ICON_BUTTON_SIZE, DEFAULT_ICON_SIZE, toCssUnit } from '@opentiny/tiny-robot-core/icon-button'
import '@opentiny/tiny-robot-styles/icon-button.css'
import { IconButtonProps } from './index.type'

const props = withDefaults(defineProps<IconButtonProps>(), {
  size: DEFAULT_ICON_BUTTON_SIZE,
  svgSize: DEFAULT_ICON_SIZE,
})

const size = computed(() => toCssUnit(props.size))
const svgSize = computed(() => toCssUnit(props.svgSize))
</script>

<template>
  <button :class="['tr-icon-button', { rounded: props.rounded }]" :style="{ width: size, height: size }">
    <component :is="props.icon" :style="{ width: svgSize, height: svgSize, fontSize: svgSize }" />
  </button>
</template>
