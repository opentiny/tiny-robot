<script setup lang="ts">
import { useMessageContent } from '../composables'
import { BubbleContentRendererProps } from '../index.type'

const props = defineProps<BubbleContentRendererProps>()

const { contentText: content } = useMessageContent(props)
</script>

<template>
  <p v-if="content" class="tr-bubble__text" data-type="text">
    {{ content }}
  </p>
</template>
