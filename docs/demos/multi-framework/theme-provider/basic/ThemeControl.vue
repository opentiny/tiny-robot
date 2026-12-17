<script setup lang="ts">
import { useTheme } from '@opentiny/tiny-robot'

const { resolvedColorMode, toggleColorMode } = useTheme()
</script>

<template>
  <button type="button" style="color: var(--tr-text-primary)" @click="toggleColorMode">
    {{ resolvedColorMode === 'light' ? '切换为暗色' : '切换为亮色' }}
  </button>
</template>
