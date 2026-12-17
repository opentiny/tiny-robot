import { readFileSync } from 'node:fs'

const { dependencies } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))

export const runtimeVersions = {
  vue: dependencies.vue,
  react: dependencies.react,
  angular: dependencies['@angular/core'],
}

export const runtimeModules = {
  vue: ['vue'],
  react: ['react', 'react-dom/client', 'react/jsx-runtime'],
  angular: ['@angular/core', '@angular/compiler', '@angular/platform-browser'],
}

export const runtimeAssets = Object.fromEntries(
  Object.entries(runtimeVersions).map(([framework, version]) => [framework, `vendor/${framework}-${version}.js`]),
)

export const runtimeAssetManifest = Object.fromEntries(
  Object.entries(runtimeAssets).map(([framework, path]) => [
    path,
    { framework, version: runtimeVersions[framework], entry: `vendor/${framework}.ts` },
  ]),
)

export const bundledRuntimes = Object.fromEntries(
  Object.entries(runtimeModules).map(([framework, modules]) => [
    framework,
    {
      version: runtimeVersions[framework],
      imports: Object.fromEntries(modules.map((name) => [name, './' + runtimeAssets[framework]])),
    },
  ]),
)
