import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { compileAngular } from './angular.js'
import {
  pruneGeneratedFiles,
  removeGeneratedPathConflicts,
  writeGeneratedFile,
  type GeneratedContent,
} from './generated-files.js'
import { demoRegistryPath, prepareExamples } from './prepare.js'

export async function createDemoSnapshot(
  examplesDir: string,
  autoRegister: boolean,
  cacheRoot = examplesDir,
  playgroundExamples: readonly string[] = [],
) {
  const { files, angularFiles, registry, snippets, playground } = prepareExamples(
    examplesDir,
    autoRegister,
    playgroundExamples,
  )
  mkdirSync(cacheRoot, { recursive: true })
  const directory = mkdtempSync(join(cacheRoot, '.demo-snapshot-'))
  const generatedDir = join(directory, '.generated')
  const angularDir = join(directory, '.angular')
  const output = new Map<string, GeneratedContent>()

  function dispose() {
    process.off('exit', dispose)
    rmSync(directory, { recursive: true, force: true })
  }

  function write(path: string, content: GeneratedContent) {
    writeGeneratedFile(join(directory, path), content)
    output.set(path, content)
  }

  process.once('exit', dispose)
  try {
    for (const [file, content] of files) write(join('.generated', file), content)
    const angular = await compileAngular(
      generatedDir,
      angularDir,
      angularFiles.map((file) => join(generatedDir, file)),
      (file) => {
        const path = relative(generatedDir, file)
        const content = files.get(path)
        if (content === undefined) throw new Error(`找不到 Angular 示例样式引用的文件：${file}`)
        const target = join('public', 'angular-assets', path)
        if (!output.has(target)) write(target, content)
        return './angular-assets/' + path.split(sep).map(encodeURIComponent).join('/')
      },
    )
    for (const [file, content] of angular) write(relative(directory, file), content)

    // Angular emits JS and resolves template/style resources from the source snapshot.
    // Keep other relative runtime assets beside that JS.
    for (const [file, content] of files) {
      const target = join('.angular', file)
      if (!/\.(?:vue|tsx?|mts|cts)$/.test(file) && !output.has(target)) write(target, content)
    }

    if (registry !== undefined) write(relative(directory, demoRegistryPath(directory)), registry)

    if (playground.size) write('public/playground.json', JSON.stringify(Object.fromEntries(playground)))
    return { directory, output, snippets, dispose }
  } catch (error) {
    dispose()
    throw error
  }
}

export function publishDevSnapshot(outputDir: string, snapshot: Awaited<ReturnType<typeof createDemoSnapshot>>) {
  const root = resolve(outputDir)
  const managed = ['.generated', '.angular', 'public'].map((name) => join(root, name))
  const expected = new Set([...snapshot.output.keys()].map((path) => join(root, path)))
  const directories = new Set<string>()
  for (const file of expected) {
    for (let parent = dirname(file); parent !== root && !directories.has(parent); parent = dirname(parent)) {
      directories.add(parent)
    }
  }
  for (const directory of managed) removeGeneratedPathConflicts(directory, expected, directories)

  // Publish a registry only after its files are ready, then remove stale modules.
  for (const [path, content] of snapshot.output) writeGeneratedFile(join(root, path), content)
  for (const directory of managed) pruneGeneratedFiles(directory, expected)
}
