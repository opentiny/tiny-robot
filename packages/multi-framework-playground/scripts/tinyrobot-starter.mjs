import { createPlaygroundUrl } from './project-url.mjs'

export async function createStarterHash() {
  const tinyRobotVersion = 'latest'
  const link = await createPlaygroundUrl('https://playground.invalid/', {
    framework: 'vue',
    entry: 'App.vue',
    componentExport: 'default',
    tinyRobotVersion,
    files: {
      'App.vue': `<script setup lang="ts">
import { TrBubble } from '@opentiny/tiny-robot'
import './style.css'
</script>

<template>
  <TrBubble content="TinyRobot 可以帮助你构建聊天和 AI 对话界面。" />
</template>
`,
      'style.css': `@import url('https://cdn.jsdelivr.net/npm/@opentiny/tiny-robot@${tinyRobotVersion}/dist/style.css') layer(base);
@import url('https://cdn.jsdelivr.net/npm/@opentiny/vue-theme@3.22.0/index.min.css') layer(base);
`,
    },
  })
  return new URL(link).hash
}
