<script setup lang="ts">
import type { BubbleContentRendererProps } from '@opentiny/tiny-robot'

defineProps<BubbleContentRendererProps>()
</script>

<template>
  <div data-testid="secondary-content-renderer">Secondary renderer</div>
</template>
