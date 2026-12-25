<script setup lang="ts">
import { BubbleList, type BubbleMessage } from '@opentiny/tiny-robot'

defineProps<{ messages: BubbleMessage[] }>()
</script>

<template>
  <BubbleList :messages="messages" />
</template>
