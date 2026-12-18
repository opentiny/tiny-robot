<script setup lang="ts">
import { useTheme } from '@opentiny/tiny-robot'

const { theme, colorMode, setTheme, toggleColorMode, setColorMode } = useTheme()
</script>

<template>
  <p>当前主题：{{ theme || '默认' }}，颜色模式：{{ colorMode }}</p>
  <div class="theme-provider-demo-controls">
    <button type="button" @click="setTheme('')">使用默认主题</button>
    <button type="button" @click="setTheme('custom-theme')">使用自定义主题</button>
    <button type="button" @click="toggleColorMode">切换亮暗配色</button>
    <button type="button" @click="setColorMode('auto')">跟随系统</button>
  </div>
</template>
