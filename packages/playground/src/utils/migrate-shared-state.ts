interface SharedStateFiles {
  importMapCode?: string
  cssCode?: string
}

interface SharedStateFileMap {
  'import-map.json'?: { code: string }
  'src/index.css'?: { code: string }
}

export function migrateSharedStateFiles(files: SharedStateFiles): SharedStateFiles {
  let importMapCode = files.importMapCode
  let cssCode = files.cssCode

  if (importMapCode) {
    try {
      const importMap = JSON.parse(importMapCode) as { imports?: Record<string, string> }
      const legacyImports: Record<string, [string, string]> = {
        '@vueuse/core': [
          'https://cdn.jsdelivr.net/npm/@vueuse/core@13/index.iife.min.js',
          'https://esm.sh/@vueuse/core@13?external=vue',
        ],
        dompurify: ['https://cdn.jsdelivr.net/npm/dompurify@3/dist/purify.min.js', 'https://esm.sh/dompurify@3'],
        'markdown-it': [
          'https://cdn.jsdelivr.net/npm/markdown-it@14/dist/markdown-it.min.js',
          'https://esm.sh/markdown-it@14',
        ],
        echarts: ['https://cdn.jsdelivr.net/npm/echarts@5/dist/echarts.min.js', 'https://esm.sh/echarts@5'],
      }
      let importMapChanged = false

      for (const [name, [legacyUrl, esmUrl]] of Object.entries(legacyImports)) {
        if (importMap.imports?.[name] === legacyUrl) {
          importMap.imports[name] = esmUrl
          importMapChanged = true
        }
      }

      if (importMapChanged) importMapCode = JSON.stringify(importMap, null, 2)
    } catch {
      // Keep invalid user-edited Import Maps unchanged.
    }
  }

  if (cssCode) {
    cssCode = cssCode.replace(
      /^(@import url\('https:\/\/cdn\.jsdelivr\.net\/npm\/@opentiny\/tiny-robot@[^/'"]+\/dist\/style\.css'\)) layer\(base\);\r?$/gm,
      '$1;',
    )
  }

  return { importMapCode, cssCode }
}

export function applySharedStateMigration(files: SharedStateFileMap): string | undefined {
  const importMapFile = files['import-map.json']
  const indexCssFile = files['src/index.css']
  const migrated = migrateSharedStateFiles({
    importMapCode: importMapFile?.code,
    cssCode: indexCssFile?.code,
  })
  const importMapChanged = !!importMapFile && importMapFile.code !== migrated.importMapCode

  if (importMapChanged && importMapFile && migrated.importMapCode) {
    importMapFile.code = migrated.importMapCode
  }

  if (indexCssFile && indexCssFile.code !== migrated.cssCode && migrated.cssCode !== undefined) {
    indexCssFile.code = migrated.cssCode
  }

  return importMapChanged ? migrated.importMapCode : undefined
}
