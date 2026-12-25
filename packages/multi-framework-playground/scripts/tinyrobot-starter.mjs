import { createPlaygroundUrl } from './project-url.mjs'
import { createVueDemoUrl } from './vue-demo.mjs'

export async function createStarterHash(workspace = false) {
  const tinyRobotVersion = 'latest'
  const bubbleEntry = '@opentiny/tiny-robot/dist/bubble/index.js'
  const files = {
    'App.vue': `<script setup lang="ts">
import { Bubble as TrBubble } from '${workspace ? '@opentiny/tiny-robot' : bubbleEntry}'
</script>

<template>
  <TrBubble content="TinyRobot 可以帮助你构建聊天和 AI 对话界面。" />
</template>
`,
  }
  if (workspace) {
    const url = await createVueDemoUrl('https://playground.invalid/', { entry: 'App.vue', files, workspace })
    return new URL(url).hash
  }
  const cdn = 'https://cdn.jsdelivr.net/npm/'
  const bubbleURL = `${cdn}@opentiny/tiny-robot@${tinyRobotVersion}/dist/bubble/index.js`
  const link = await createPlaygroundUrl('https://playground.invalid/', {
    framework: 'vue',
    entry: 'App.vue',
    stylesheet: 'style.css',
    tinyRobotVersion,
    importMap: {
      imports: {
        [bubbleEntry]: bubbleURL,
        '@opentiny/tiny-robot-svgs': `${cdn}@opentiny/tiny-robot-svgs@${tinyRobotVersion}/dist/tiny-robot-svgs.js`,
        dompurify: cdn + 'dompurify@3.5.1/dist/purify.es.mjs',
        echarts: cdn + 'echarts@5.6.0/dist/echarts.esm.min.js',
        'markdown-it': cdn + 'markdown-it@14.3.3/+esm',
      },
    },
    files: {
      ...files,
      'style.css': `@import url('${cdn}@opentiny/tiny-robot@${tinyRobotVersion}/dist/style.css') layer(base);
@import url('${cdn}@opentiny/vue-theme@3.22.0/index.min.css') layer(base);
`,
    },
  })
  return new URL(link).hash
}
