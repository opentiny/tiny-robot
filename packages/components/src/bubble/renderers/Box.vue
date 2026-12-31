<script setup lang="ts">
import type { BubbleBoxRendererProps } from '../index.type'

defineProps<BubbleBoxRendererProps>()
</script>

<template>
  <div class="tr-bubble__box tr-bubble__box--default" data-box-type="box">
    <slot />
  </div>
</template>
