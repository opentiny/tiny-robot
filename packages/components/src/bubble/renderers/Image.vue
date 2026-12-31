<script setup lang="ts">
import { bubbleImageUrl } from '@opentiny/tiny-robot-core/bubble'
import { computed, ref, watch } from 'vue'
import { useMessageContent } from '../composables'
import type { BubbleContentRendererProps, ChatMessageContentItem } from '../index.type'

const props = defineProps<BubbleContentRendererProps<ChatMessageContentItem[]>>()

const isLoaded = ref(false)
const { content } = useMessageContent(props)
const imageUrl = computed(() => bubbleImageUrl(content.value))

watch(imageUrl, () => {
  isLoaded.value = false
})
</script>

<template>
  <img
    class="tr-bubble__image"
    :class="{ loading: !isLoaded }"
    :src="imageUrl"
    :alt="content?.text"
    loading="lazy"
    @load="isLoaded = true"
    @error="isLoaded = true"
    data-type="image"
  />
</template>
