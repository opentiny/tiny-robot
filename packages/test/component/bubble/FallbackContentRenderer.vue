<script setup lang="ts">
import type { BubbleContentRendererProps } from '@opentiny/tiny-robot'

const props = defineProps<BubbleContentRendererProps>()
</script>

<template>
  <div data-testid="fallback-content-renderer">Fallback content {{ props.contentIndex }}</div>
</template>
