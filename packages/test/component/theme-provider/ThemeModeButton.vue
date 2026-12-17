<script setup lang="ts">
import { useTheme } from '@opentiny/tiny-robot'

const { toggleColorMode } = useTheme()
</script>

<template>
  <button type="button" class="theme-control" @click="toggleColorMode()">
    <slot />
  </button>
</template>

<style scoped>
.theme-control {
  color: var(--tr-text-primary);
}
</style>
