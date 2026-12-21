import { ImportMap } from '@vue/repl'

interface ImportMapOptions {
  tinyRobotVersion: string
  builtinImportMap?: ImportMap
  extraImports?: Record<string, string>
}

// Browsers load CSS imports through a JavaScript module that adds a stylesheet.
function stylesheetModule(url: string) {
  const code = `const link = document.createElement('link');
link.rel = 'stylesheet';
link.href = ${JSON.stringify(url)};
document.head.appendChild(link);`
  return `data:text/javascript,${encodeURIComponent(code)}`
}

export function generateImportMap(options: ImportMapOptions) {
  const { tinyRobotVersion, builtinImportMap, extraImports } = options
  const vanillaBaseUrl = `https://cdn.jsdelivr.net/npm/@opentiny/tiny-robot@${tinyRobotVersion}/dist/vanilla`
  const chatPackage = `@opentiny/tiny-robot-chat@${tinyRobotVersion}`
  const chatExternal = ['vue', '@opentiny/tiny-robot', '@opentiny/tiny-robot-kit', '@opentiny/tiny-robot-svgs'].join(
    ',',
  )

  // Keep Monaco's shared registries in a single module graph. Independently
  // bundling the editor and language registration creates separate registries.
  const monacoBaseUrl = 'https://esm.sh/monaco-editor@0.57.0'
  const monacoEditorModule = `const link = document.createElement('link');
link.rel = 'stylesheet';
link.href = ${JSON.stringify(`${monacoBaseUrl}/es2022/editor/editor.api.css`)};
await new Promise((resolve, reject) => {
  link.onload = resolve;
  link.onerror = () => reject(new Error('Failed to load Monaco editor styles'));
  document.head.appendChild(link);
});
export * from ${JSON.stringify(`${monacoBaseUrl}/editor/editor.api?target=es2022`)};`

  const extraImportsMap = Object.entries(extraImports || {})
    .map(([pkg, version]) => {
      return {
        [pkg]: `https://cdn.jsdelivr.net/npm/${pkg}@${version}`,
      }
    })
    .reduce((acc, curr) => {
      return { ...acc, ...curr }
    }, {})

  const importMap: ImportMap = {
    imports: {
      ...builtinImportMap?.imports,
      // TinyRobot 相关包 - 使用统一版本号
      '@opentiny/tiny-robot': `https://cdn.jsdelivr.net/npm/@opentiny/tiny-robot@${tinyRobotVersion}/dist/index.min.js`,
      '@opentiny/tiny-robot/vanilla': `${vanillaBaseUrl}/index.js`,
      '@opentiny/tiny-robot/vanilla/style.css': stylesheetModule(`${vanillaBaseUrl}/style.css`),
      '@opentiny/tiny-robot-chat': `https://esm.sh/${chatPackage}?bundle&external=${chatExternal}`,
      '@opentiny/tiny-robot-chat/dist/style.css': stylesheetModule(
        `https://cdn.jsdelivr.net/npm/${chatPackage}/dist/style.css`,
      ),
      '@opentiny/tiny-robot-svgs': `https://cdn.jsdelivr.net/npm/@opentiny/tiny-robot-svgs@${tinyRobotVersion}/dist/tiny-robot-svgs.min.js`,
      '@opentiny/tiny-robot-kit': `https://cdn.jsdelivr.net/npm/@opentiny/tiny-robot-kit@${tinyRobotVersion}/dist/index.mjs`,

      // TinyVue 相关包
      '@opentiny/vue': 'https://cdn.jsdelivr.net/npm/@opentiny/vue-runtime@3/dist3/tiny-vue-pc.mjs',
      '@opentiny/vue-icon': 'https://cdn.jsdelivr.net/npm/@opentiny/vue-runtime@3/dist3/tiny-vue-icon.mjs',
      '@opentiny/vue-locale': 'https://cdn.jsdelivr.net/npm/@opentiny/vue-runtime@3/dist3/tiny-vue-locale.mjs',
      '@opentiny/vue-common': 'https://cdn.jsdelivr.net/npm/@opentiny/vue-runtime@3/dist3/tiny-vue-common.mjs',

      // 其他常用库
      '@opentiny/next-sdk': 'https://esm.sh/@opentiny/next-sdk@0.4.11?bundle',
      '@vueuse/core': 'https://cdn.jsdelivr.net/npm/@vueuse/core@13/index.iife.min.js',
      dompurify: 'https://cdn.jsdelivr.net/npm/dompurify@3/dist/purify.min.js',
      'markdown-it': 'https://cdn.jsdelivr.net/npm/markdown-it@14/dist/markdown-it.min.js',
      echarts: 'https://cdn.jsdelivr.net/npm/echarts@5/dist/echarts.min.js',
      idb: 'https://cdn.jsdelivr.net/npm/idb@8/+esm',
      yaml: 'https://cdn.jsdelivr.net/npm/yaml@2/browser/index.min.js',
      'monaco-editor/editor/editor.api': `data:text/javascript,${encodeURIComponent(monacoEditorModule)}`,
      'monaco-editor/languages/definitions/typescript/register': `${monacoBaseUrl}/languages/definitions/typescript/register?bundle=false&target=es2022`,
      // Route the language module's relative editor import to the same bundled
      // API, avoiding duplicate registries and raw CSS imports in the browser.
      [`${monacoBaseUrl}/es2022/esm/vs/editor/editor.api.nobundle.mjs`]: `data:text/javascript,${encodeURIComponent(monacoEditorModule)}`,

      // Tiptap 编辑器相关包 (用于 Sender 组件)
      // 使用 esm.sh CDN，自动处理子路径导入和依赖解析
      // 添加 ?external=vue 参数，避免 Vue 版本冲突
      '@tiptap/core': 'https://esm.sh/@tiptap/core@3.17.1',
      '@tiptap/vue-3': 'https://esm.sh/@tiptap/vue-3@3.17.1?external=vue',
      '@tiptap/pm/state': 'https://esm.sh/@tiptap/pm@3.17.1/state',
      '@tiptap/pm/view': 'https://esm.sh/@tiptap/pm@3.17.1/view',
      '@tiptap/pm/model': 'https://esm.sh/@tiptap/pm@3.17.1/model',
      '@tiptap/extension-document': 'https://esm.sh/@tiptap/extension-document@3.17.1',
      '@tiptap/extension-paragraph': 'https://esm.sh/@tiptap/extension-paragraph@3.17.1',
      '@tiptap/extension-text': 'https://esm.sh/@tiptap/extension-text@3.17.1',
      '@tiptap/extension-history': 'https://esm.sh/@tiptap/extension-history@3.17.1',
      '@tiptap/extension-placeholder': 'https://esm.sh/@tiptap/extension-placeholder@3.17.1',
      '@tiptap/extension-character-count': 'https://esm.sh/@tiptap/extension-character-count@3.17.1',

      ...extraImportsMap,
    },
  }

  return importMap
}
