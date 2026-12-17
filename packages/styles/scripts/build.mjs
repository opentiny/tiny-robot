import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import less from 'less'

const __dirname = dirname(fileURLToPath(import.meta.url))
const pkgDir = resolve(__dirname, '..')
const srcDir = resolve(pkgDir, 'src')
const componentsDir = resolve(srcDir, 'components')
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

const tokenBundles = [
  readFileSync(resolve(srcDir, 'tokens/variables.css'), 'utf8').trim(),
  readFileSync(resolve(srcDir, 'tokens/animations.css'), 'utf8').trim(),
  readFileSync(resolve(srcDir, 'tokens/root.css'), 'utf8').trim(),
]

const componentBundles = []
const builtFiles = ['dist/tokens.css']

if (existsSync(componentsDir)) {
  const componentFiles = readdirSync(componentsDir)
    .filter((file) => file.endsWith('.less'))
    .sort()

  for (const file of componentFiles) {
    const name = basename(file, '.less')
    const varsPath = resolve(srcDir, 'tokens', `${name}-vars.less`)
    const parts = []

    if (existsSync(varsPath)) {
      const variables = (await compileLess(varsPath)).trim()
      parts.push(variables)
      if (name === 'attachments') {
        // Keep the Attachments tokens previously shipped in the global token entry.
        tokenBundles.push(variables)
      }
    }

    const rules = (await compileLess(resolve(componentsDir, file))).trim()
    parts.push(rules)

    const componentCss = parts.filter(Boolean).join('\n\n')
    writeFileSync(resolve(distDir, `${name}.css`), `${componentCss}\n`, 'utf8')
    builtFiles.push(`dist/${name}.css`)
    componentBundles.push(name === 'attachments' ? rules : componentCss)
  }
}

const tokensCss = tokenBundles.join('\n\n')
const indexCss = [tokensCss, ...componentBundles].filter(Boolean).join('\n\n')

writeFileSync(resolve(distDir, 'tokens.css'), `${tokensCss}\n`, 'utf8')
writeFileSync(resolve(distDir, 'index.css'), `${indexCss}\n`, 'utf8')
builtFiles.push('dist/index.css')

console.log(`[tiny-robot-styles] Built ${builtFiles.join(', ')}`)
