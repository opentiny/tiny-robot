import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build } from 'vite'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const pkgRoot = path.resolve(__dirname, '..')
const localesSrcRoot = path.resolve(pkgRoot, 'src/vanilla/locales')
const localesDistRoot = path.resolve(pkgRoot, 'dist/vanilla/locales')

function discoverVanillaLocaleEntries() {
  const entries = {}
  const languages = []
  for (const langDir of fs.readdirSync(localesSrcRoot, { withFileTypes: true })) {
    if (!langDir.isDirectory()) continue
    languages.push(langDir.name)
    const langPath = path.join(localesSrcRoot, langDir.name)
    for (const file of fs.readdirSync(langPath, { withFileTypes: true })) {
      if (!file.isFile() || !file.name.endsWith('.ts') || file.name.endsWith('.d.ts')) continue
      const stem = file.name.slice(0, -3)
      entries[`${langDir.name}/${stem}`] = path.join(langPath, file.name)
    }
  }
  return { entries, languages: languages.sort() }
}

function deepFreezeSnippet(value) {
  if (typeof value !== 'object' || value === null) {
    return JSON.stringify(value)
  }
  const props = Object.entries(value)
    .map(([k, v]) => `${JSON.stringify(k)}:${deepFreezeSnippet(v)}`)
    .join(',')
  return `Object.freeze({${props}})`
}

async function run() {
  const { entries, languages } = discoverVanillaLocaleEntries()

  // 1. Build pure-data ESM subpaths into dist/vanilla/locales/<lang>/*.js
  await build({
    configFile: false,
    logLevel: 'warn',
    build: {
      outDir: localesDistRoot,
      emptyOutDir: false,
      minify: false,
      sourcemap: false,
      lib: {
        entry: entries,
        formats: ['es'],
      },
      rollupOptions: {
        output: {
          entryFileNames: '[name].js',
          chunkFileNames: '[name].js',
        },
      },
    },
    plugins: [
      {
        name: 'verify-vanilla-locale-purity',
        generateBundle(_options, bundle) {
          for (const output of Object.values(bundle)) {
            if (output.type !== 'chunk') continue
            for (const moduleId of Object.keys(output.modules)) {
              if (/node_modules\/(?:vue|@vue|react|@angular|@floating-ui)/.test(moduleId)) {
                throw new Error(`Vanilla locale output has forbidden framework dependency: ${moduleId}`)
              }
            }
          }
        },
      },
    ],
  })

  // 2. Emit zero-side-effect global IIFE scripts: dist/vanilla/locales/<lang>.global.js
  for (const lang of languages) {
    const esmEntry = path.join(localesDistRoot, lang, 'index.js')
    const mod = await import(`${pathToFileURL(esmEntry).href}?t=${Date.now()}`)
    const pack = mod.default
    if (!pack || typeof pack !== 'object' || pack.locale !== lang) {
      throw new Error(`Invalid vanilla locale pack exported by ${esmEntry}`)
    }

    const globalScript = `(function(g){var pack=${deepFreezeSnippet(pack)};var reg=g.TinyRobotVanillaLocales;if(!reg||typeof reg!=='object'){reg={};g.TinyRobotVanillaLocales=reg;}if(!Object.prototype.hasOwnProperty.call(reg,${JSON.stringify(lang)})){Object.defineProperty(reg,${JSON.stringify(lang)},{value:pack,enumerable:true,writable:false,configurable:false});}})(typeof globalThis!=='undefined'?globalThis:typeof window!=='undefined'?window:this);\n`
    fs.writeFileSync(path.join(localesDistRoot, `${lang}.global.js`), globalScript, 'utf8')
  }
}

run().catch((error) => {
  console.error(error)
  process.exit(1)
})
