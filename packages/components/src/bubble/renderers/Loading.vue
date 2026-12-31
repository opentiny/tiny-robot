<script setup lang="ts">
import { IconLoading } from '@opentiny/tiny-robot-svgs'
import { BubbleContentRendererProps } from '../index.type'

defineProps<BubbleContentRendererProps>()
</script>

<template>
  <div class="tr-bubble__loading" data-type="loading">
    <IconLoading />
  </div>
</template>
