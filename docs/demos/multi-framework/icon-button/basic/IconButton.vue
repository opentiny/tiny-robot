<script setup lang="ts">
import { ref } from 'vue'
import { TrIconButton } from '@opentiny/tiny-robot'
import { IconEditPen } from '@opentiny/tiny-robot-svgs'

const editing = ref(false)
</script>

<template>
  <TrIconButton
    type="button"
    aria-label="编辑消息"
    :aria-expanded="editing"
    :icon="IconEditPen"
    :size="36"
    :svg-size="18"
    @click="editing = !editing"
  />
  <p v-if="editing">
    <label>消息 <input value="会议改到周五" /></label>
  </p>
</template>
