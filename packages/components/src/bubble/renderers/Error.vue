<script setup lang="ts">
import { bubbleErrorText } from '@opentiny/tiny-robot-core/bubble'
import type { BubbleErrorRendererProps } from '../index.type'

defineProps<BubbleErrorRendererProps>()
</script>

<template>
  <div class="tr-bubble__error" role="alert">{{ bubbleErrorText(message.state?.error) }}</div>
</template>
