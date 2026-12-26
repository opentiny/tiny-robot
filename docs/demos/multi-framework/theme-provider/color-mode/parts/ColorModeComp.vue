<script setup lang="ts">
import { useTheme } from '@opentiny/tiny-robot'

const { colorMode, resolvedColorMode, toggleColorMode, setColorMode } = useTheme()
</script>

<template>
  <p>颜色模式：{{ colorMode }}，实际配色：{{ resolvedColorMode }}</p>
  <div class="theme-provider-demo-controls">
    <button type="button" @click="toggleColorMode">切换亮暗配色</button>
    <button type="button" @click="setColorMode('light')">亮色</button>
    <button type="button" @click="setColorMode('dark')">暗色</button>
    <button type="button" @click="setColorMode('auto')">跟随系统</button>
  </div>
</template>
