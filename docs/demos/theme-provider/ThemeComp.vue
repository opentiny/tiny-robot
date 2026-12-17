<script setup lang="ts">
import { useTheme } from '@opentiny/tiny-robot'

const { setTheme, theme } = useTheme()
</script>

<template>
  <p>当前主题：{{ theme || '默认' }}</p>
  <div class="theme-provider-demo-controls">
    <button type="button" @click="setTheme('')">使用默认主题</button>
    <button type="button" @click="setTheme('custom-theme')">使用自定义主题</button>
  </div>
</template>
