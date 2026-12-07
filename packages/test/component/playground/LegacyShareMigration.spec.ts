import { expect, test } from '@playwright/experimental-ct-vue'
import { migrateSharedStateFiles } from '../../../playground/src/utils/migrate-shared-state'

const oldImportMap = JSON.stringify({
  imports: {
    '@vueuse/core': 'https://cdn.jsdelivr.net/npm/@vueuse/core@13/index.iife.min.js',
    dompurify: 'https://cdn.jsdelivr.net/npm/dompurify@3/dist/purify.min.js',
    'markdown-it': 'https://cdn.jsdelivr.net/npm/markdown-it@14/dist/markdown-it.min.js',
    echarts: 'https://cdn.jsdelivr.net/npm/echarts@5/dist/echarts.min.js',
    custom: 'https://example.com/custom-module.js',
  },
})

const oldCss = `@import url('https://cdn.jsdelivr.net/npm/@opentiny/tiny-robot@1.0.2-rc.3/dist/style.css') layer(base);
@import url('https://cdn.jsdelivr.net/npm/@opentiny/vue-theme@3.22.0/index.min.css') layer(base);`

test('migrates legacy default CDN and TinyRobot style entries from shared state', () => {
  const migrated = migrateSharedStateFiles({ importMapCode: oldImportMap, cssCode: oldCss })
  const imports = JSON.parse(migrated.importMapCode!).imports

  expect(imports).toMatchObject({
    '@vueuse/core': 'https://esm.sh/@vueuse/core@13?external=vue',
    dompurify: 'https://esm.sh/dompurify@3',
    'markdown-it': 'https://esm.sh/markdown-it@14',
    echarts: 'https://esm.sh/echarts@5',
    custom: 'https://example.com/custom-module.js',
  })
  expect(migrated.cssCode).toContain(
    "@import url('https://cdn.jsdelivr.net/npm/@opentiny/tiny-robot@1.0.2-rc.3/dist/style.css');",
  )
  expect(migrated.cssCode).toContain(
    "@import url('https://cdn.jsdelivr.net/npm/@opentiny/vue-theme@3.22.0/index.min.css') layer(base);",
  )
})

test('leaves user-customized Import Map and CSS entries unchanged', () => {
  const importMapCode = JSON.stringify({
    imports: {
      'markdown-it': 'https://example.com/markdown-it.js',
      custom: 'https://cdn.jsdelivr.net/npm/custom-package@1/+esm',
    },
  })
  const cssCode = "@import url('https://example.com/tiny-robot.css') layer(base);"

  expect(migrateSharedStateFiles({ importMapCode, cssCode })).toEqual({ importMapCode, cssCode })
})
