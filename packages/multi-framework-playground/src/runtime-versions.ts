import type { Framework } from './project-link.mjs'
import { readRuntimeVersion } from './import-map'
import {
  angularImports,
  angularPeers,
  frameworkPackages,
  hasOptionalAngularModules,
  jsDelivr,
  matchesRuntime,
  npmMetadata,
  reactImports,
  zoneTaskTracking,
} from './runtime-presets'

type Runtime = { version: string; imports: Record<string, string> }

declare const __PLAYGROUND_BUNDLED_RUNTIMES__: Record<Framework, Runtime>

const selectableVersions = {
  vue: /^3\.(?:[3-9]|\d{2,})\.\d+(?:-(?:beta|rc)\.\d+)?$/,
  react: /^(?:1[89]|[2-9]\d|\d{3,})\.\d+\.\d+(?:-rc\.\d+)?$/,
  angular: /^(?:[2-9]\d|\d{3,})\.\d+\.\d+(?:-(?:next|rc)\.\d+)?$/,
}

export async function loadRuntimeVersions(framework: Framework) {
  const response = await fetch(npmMetadata + frameworkPackages[framework], {
    signal: AbortSignal.timeout(8000),
  })
  if (!response.ok) throw new Error('无法加载版本')
  const { versions } = await response.json()
  if (!Array.isArray(versions)) throw new Error('无法加载版本')
  return (versions as unknown[]).filter(
    (version): version is string => typeof version === 'string' && selectableVersions[framework].test(version),
  )
}

function onlineImports(
  framework: Framework,
  version: string,
  imports: Record<string, unknown>,
): Record<string, string> {
  if (framework === 'vue') return { vue: `${jsDelivr}vue@${version}/dist/vue.esm-browser.prod.js` }
  return framework === 'react' ? reactImports(version, imports) : angularImports(version, imports)
}

export function bundledRuntimeLabel(framework: Framework) {
  return `${__PLAYGROUND_BUNDLED_RUNTIMES__[framework].version} · 默认`
}

export function currentRuntime(framework: Framework, imports: Record<string, unknown>, base: string) {
  const bundled = __PLAYGROUND_BUNDLED_RUNTIMES__[framework]
  if (matchesRuntime(imports, bundled.imports)) return { id: 'bundled', label: bundledRuntimeLabel(framework) }

  const version = readRuntimeVersion(framework, imports, base)
  if (version && matchesRuntime(imports, onlineImports(framework, version, imports))) {
    return { id: version, label: version }
  }
  return { id: 'custom', label: version ? `${version} · 自定义` : '自定义' }
}

export function changeRuntime(framework: Framework, imports: Record<string, unknown>, id: string, base: string) {
  const bundled = id === 'bundled'
  if (!bundled && !selectableVersions[framework].test(id)) return
  const preset = __PLAYGROUND_BUNDLED_RUNTIMES__[framework]
  const version = bundled ? preset.version : id
  // Extra Angular packages need to share the CDN copy of @angular/core at the default version too.
  const useLocal = bundled && !(framework === 'angular' && hasOptionalAngularModules(imports))
  const selected = useLocal ? { ...preset.imports } : onlineImports(framework, version, imports)
  if (framework === 'react' && useLocal && Object.hasOwn(imports, 'react-dom')) {
    selected['react-dom'] = preset.imports.react
  }
  if (framework === 'angular' && useLocal) {
    for (const name of ['@angular/common', '@angular/common/http']) {
      if (Object.hasOwn(imports, name)) selected[name] = preset.imports['@angular/core']
    }
  }
  const next = { ...imports }
  if (framework === 'angular') {
    if (useLocal) {
      const previous = readRuntimeVersion(framework, imports, base)
      if (previous) {
        for (const [name, url] of Object.entries(angularImports(previous, imports))) {
          if (!Object.hasOwn(selected, name) && next[name] === url) delete next[name]
        }
      }
    } else {
      for (const [name, url] of Object.entries(angularPeers)) next[name] ??= url
      if (Number(version.split('.')[0]) >= 22) next['zone.js/plugins/task-tracking'] ??= zoneTaskTracking
    }
  }
  return JSON.stringify({ imports: { ...next, ...selected } }, null, 2) + '\n'
}
