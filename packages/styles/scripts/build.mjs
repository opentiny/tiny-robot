import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import less from 'less'

const __dirname = dirname(fileURLToPath(import.meta.url))
const pkgDir = resolve(__dirname, '..')
const srcDir = resolve(pkgDir, 'src')
const distDir = resolve(pkgDir, 'dist')

mkdirSync(distDir, { recursive: true })

async function compileLess(entryPath) {
  const source = readFileSync(entryPath, 'utf8')
  const result = await less.render(source, {
    filename: entryPath,
    paths: [dirname(entryPath), srcDir],
  })
  return result.css
}

const tokensCss = [
  readFileSync(resolve(srcDir, 'tokens/variables.css'), 'utf8').trim(),
  readFileSync(resolve(srcDir, 'tokens/animations.css'), 'utf8').trim(),
  readFileSync(resolve(srcDir, 'tokens/root.css'), 'utf8').trim(),
].join('\n\n')

const modelSelectorVarsCss = await compileLess(resolve(srcDir, 'tokens/model-selector-vars.less'))
const modelSelectorComponentCss = await compileLess(resolve(srcDir, 'components/model-selector.less'))
const modelSelectorCss = [modelSelectorVarsCss.trim(), modelSelectorComponentCss.trim()].join('\n\n')

const indexCss = [tokensCss, modelSelectorCss].join('\n\n')

writeFileSync(resolve(distDir, 'tokens.css'), `${tokensCss}\n`, 'utf8')
writeFileSync(resolve(distDir, 'model-selector.css'), `${modelSelectorCss}\n`, 'utf8')
writeFileSync(resolve(distDir, 'index.css'), `${indexCss}\n`, 'utf8')

console.log('[tiny-robot-styles] Built dist/tokens.css, dist/model-selector.css, dist/index.css')
