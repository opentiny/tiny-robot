import { createPlaygroundUrl } from './project-url.mjs'

export async function createStarterHash() {
  const tinyRobotVersion = 'latest'
  const bubbleEntry = '@opentiny/tiny-robot/dist/bubble/index.js'
  // Keep the button styles in the project's stylesheet and let the CDN tree shake TinyVue.
  const bubbleURL = `https://esm.sh/@opentiny/tiny-robot@${tinyRobotVersion}/dist/bubble/index.js?bundle&external=vue,@opentiny/vue-theme/images/image-error.jpg&target=es2022`
  const link = await createPlaygroundUrl('https://playground.invalid/', {
    framework: 'vue',
    entry: 'main.ts',
    openFile: 'App.vue',
    tinyRobotVersion,
    importMap: { imports: { [bubbleEntry]: bubbleURL } },
    files: {
      'main.ts': `import { createApp } from 'vue'
import App from './App.vue'
import './style.css'

createApp(App).mount('#app')
`,
      'App.vue': `<script setup lang="ts">
import { Bubble as TrBubble } from '${bubbleEntry}'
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
