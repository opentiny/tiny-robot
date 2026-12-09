import { ImportMap } from '@vue/repl'

interface ImportMapOptions {
  tinyRobotVersion: string
  builtinImportMap?: ImportMap
  extraImports?: Record<string, string>
}

export function generateImportMap(options: ImportMapOptions) {
  const { tinyRobotVersion, builtinImportMap, extraImports } = options
  const vanillaBaseUrl = `https://cdn.jsdelivr.net/npm/@opentiny/tiny-robot@${tinyRobotVersion}/dist/vanilla`
  // 浏览器不能直接将 CSS 作为 JS 模块导入，通过模块加载样式表。
  const vanillaStyleModule = `const link = document.createElement('link');
link.rel = 'stylesheet';
link.href = ${JSON.stringify(`${vanillaBaseUrl}/style.css`)};
document.head.appendChild(link);`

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
      '@opentiny/tiny-robot/vanilla/style.css': `data:text/javascript,${encodeURIComponent(vanillaStyleModule)}`,
      '@opentiny/tiny-robot-svgs': `https://cdn.jsdelivr.net/npm/@opentiny/tiny-robot-svgs@${tinyRobotVersion}/dist/tiny-robot-svgs.min.js`,
      '@opentiny/tiny-robot-kit': `https://cdn.jsdelivr.net/npm/@opentiny/tiny-robot-kit@${tinyRobotVersion}/dist/index.mjs`,

      // TinyVue 相关包
      '@opentiny/vue': 'https://cdn.jsdelivr.net/npm/@opentiny/vue-runtime@3/dist3/tiny-vue-pc.mjs',
      '@opentiny/vue-icon': 'https://cdn.jsdelivr.net/npm/@opentiny/vue-runtime@3/dist3/tiny-vue-icon.mjs',
      '@opentiny/vue-locale': 'https://cdn.jsdelivr.net/npm/@opentiny/vue-runtime@3/dist3/tiny-vue-locale.mjs',
      '@opentiny/vue-common': 'https://cdn.jsdelivr.net/npm/@opentiny/vue-runtime@3/dist3/tiny-vue-common.mjs',

      // 其他常用库
      '@vueuse/core': 'https://esm.sh/@vueuse/core@13?external=vue',
      dompurify: 'https://esm.sh/dompurify@3',
      'markdown-it': 'https://esm.sh/markdown-it@14',
      echarts: 'https://esm.sh/echarts@5',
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

export function mergeImportMapForVersionChange(
  currentImports: Record<string, string>,
  previousImportMap: ImportMap,
  nextImportMap: ImportMap,
  previousVersion: string,
  nextVersion: string,
): ImportMap {
  const merged: ImportMap = { ...nextImportMap, imports: { ...nextImportMap.imports } }
  const tinyRobotVersionPattern = /(@opentiny\/tiny-robot(?:-[^/@]+)?@)([^/?#]+)/

  for (const [name, url] of Object.entries(currentImports)) {
    if (previousImportMap.imports?.[name] !== url) {
      const isTinyRobotPackage =
        name === '@opentiny/tiny-robot' ||
        name.startsWith('@opentiny/tiny-robot-') ||
        name.startsWith('@opentiny/tiny-robot/')
      const updatedUrl =
        isTinyRobotPackage && typeof url === 'string'
          ? url.replace(tinyRobotVersionPattern, (match, prefix: string, version: string) =>
              version === previousVersion ? `${prefix}${nextVersion}` : match,
            )
          : url
      merged.imports![name] = updatedUrl
    }
  }

  return merged
}
